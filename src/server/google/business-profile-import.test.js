// @vitest-environment node
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays } from "../analytics/visitor.js";
import { businessProfileDaily } from "../db/schema.js";
import {
  HISTORY_DAYS,
  planBusinessProfileRange,
  RECENT_DAYS,
  runBusinessProfileImport,
  SHORTER_HISTORIES,
} from "./business-profile-import.js";
import { DAILY_METRICS } from "./business-profile.js";
import { latestBusinessProfileDay } from "./store.js";

const migrationsFolder = fileURLToPath(
  new URL("../../../drizzle", import.meta.url),
);

describe("planBusinessProfileRange", () => {
  it("asks for the whole history on the first run", () => {
    expect(
      planBusinessProfileRange({ yesterday: "2026-12-02", latest: null }),
    ).toEqual({
      from: addDays("2026-12-02", -(HISTORY_DAYS - 1)),
      to: "2026-12-02",
    });
  });

  it("asks for the recent days again after that", () => {
    expect(
      planBusinessProfileRange({
        yesterday: "2026-12-02",
        latest: "2026-12-01",
      }),
    ).toEqual({
      from: addDays("2026-12-02", -(RECENT_DAYS - 1)),
      to: "2026-12-02",
    });
  });

  it("starts at the last imported day after many missed nights", () => {
    expect(
      planBusinessProfileRange({
        yesterday: "2026-12-02",
        latest: "2026-10-01",
      }),
    ).toEqual({ from: "2026-10-01", to: "2026-12-02" });
  });
});

/**
 * A fake Business Profile API: answers every day of the range asked for, up to `lastDay`, with
 * one call a day; it refuses to be called as a method of another object, like Workers.
 * @param {string} lastDay - The newest day Google has processed.
 * @param {string} [oldestDay] - The oldest day Google accepts; an older range is refused (400).
 * @returns {{ fetchFn: typeof fetch, urls: string[] }} The fake and the addresses asked for.
 */
function fakeGoogle(lastDay, oldestDay = "2000-01-01") {
  /** @type {string[]} */
  const urls = [];
  const fetchFn = vi.fn(
    /**
     * @this {unknown}
     * @param {string} url - The address.
     * @returns {Promise<Response>} The answer.
     */
    async function (url) {
      if (this !== undefined && this !== globalThis)
        throw new TypeError("Illegal invocation");
      const params = new URL(url).searchParams;
      const day = (/** @type {string} */ name) =>
        [
          params.get(`dailyRange.${name}.year`),
          params.get(`dailyRange.${name}.month`)?.padStart(2, "0"),
          params.get(`dailyRange.${name}.day`)?.padStart(2, "0"),
        ].join("-");
      urls.push(url);
      if (day("start_date") < oldestDay)
        return Response.json(
          { error: { status: "INVALID_ARGUMENT" } },
          { status: 400 },
        );
      const datedValues = [];
      for (let d = day("start_date"); d <= day("end_date"); d = addDays(d, 1)) {
        if (d > lastDay) break;
        const [year, month, date] = d.split("-").map(Number);
        datedValues.push({ date: { year, month, day: date }, value: "1" });
      }
      return Response.json({
        multiDailyMetricTimeSeries: [
          {
            dailyMetricTimeSeries: [
              { dailyMetric: "CALL_CLICKS", timeSeries: { datedValues } },
            ],
          },
        ],
      });
    },
  );
  return {
    fetchFn: /** @type {typeof fetch} */ (/** @type {unknown} */ (fetchFn)),
    urls,
  };
}

/** Made-up values: nothing real. */
const oauth = {
  clientId: "cliente-de-prueba",
  clientSecret: "secreto-de-prueba",
  refreshToken: "token-de-prueba",
};

/** A configuration made for the tests. */
const config = /** @type {import("./config.js").BusinessProfileConfig} */ ({
  configured: true,
  locationId: "1234567890",
  oauth,
});

describe("runBusinessProfileImport (in-memory Postgres)", () => {
  const db = drizzle(new PGlite());

  beforeAll(async () => {
    await migrate(db, { migrationsFolder });
  });

  beforeEach(async () => {
    await db.delete(businessProfileDaily);
  });

  /**
   * Runs the import with Google replaced by the fake.
   * @param {Date} now - The current time.
   * @param {ReturnType<typeof fakeGoogle>} google - The fake Google.
   * @returns {ReturnType<typeof runBusinessProfileImport>} The summary.
   */
  const run = (now, google) =>
    runBusinessProfileImport({
      db,
      config,
      now,
      fetchFn: google.fetchFn,
      sleep: async () => {},
      tokenFn: async (given, fetchFn) => {
        // The import hands the sign-in a plain `fetch`, never one bound to an object.
        expect(given).toBe(oauth);
        expect(typeof fetchFn).toBe("function");
        return "token-de-prueba";
      },
    });

  it("does nothing, and says why, when the settings are not there", async () => {
    const google = fakeGoogle("2026-12-02");
    const summary = await runBusinessProfileImport({
      db,
      config: { configured: false, missing: ["GOOGLE_OAUTH_REFRESH_TOKEN"] },
      now: new Date("2026-12-03T07:30:00Z"),
      fetchFn: google.fetchFn,
    });
    expect(summary).toMatchObject({ skipped: true, days: 0, rows: 0 });
    expect(summary.reason).toContain("GOOGLE_OAUTH_REFRESH_TOKEN");
    expect(google.urls).toEqual([]);
  });

  it("imports the history in one request on the first run, up to the last day Google has", async () => {
    const google = fakeGoogle("2026-11-30");
    // 07:30 UTC is 01:30 in Monterrey: "yesterday" is 2026-12-02.
    const summary = await run(new Date("2026-12-03T07:30:00Z"), google);
    const from = addDays("2026-12-02", -(HISTORY_DAYS - 1));
    const days = HISTORY_DAYS - 2;
    expect(summary).toEqual({
      skipped: false,
      days,
      rows: days * DAILY_METRICS.length,
      from,
      to: "2026-12-02",
    });
    expect(google.urls).toHaveLength(1);
    expect(await latestBusinessProfileDay(db)).toBe("2026-11-30");
  });

  it("asks only for the recent days the next night, and gives the same rows when run twice", async () => {
    await run(new Date("2026-12-03T07:30:00Z"), fakeGoogle("2026-12-01"));
    const before = await db.select().from(businessProfileDaily);
    const google = fakeGoogle("2026-12-01");
    const summary = await run(new Date("2026-12-03T07:30:00Z"), google);
    expect(summary.from).toBe(addDays("2026-12-02", -(RECENT_DAYS - 1)));
    expect(summary.days).toBe(RECENT_DAYS - 1);
    const after = await db.select().from(businessProfileDaily);
    expect(after).toHaveLength(before.length);
  });

  it("tries shorter histories on the first run when Google refuses the range", async () => {
    const google = fakeGoogle("2026-12-02", "2026-03-01");
    const summary = await run(new Date("2026-12-03T07:30:00Z"), google);
    // 540 and 365 days are refused; 180 days start after 2026-03-01.
    expect(google.urls).toHaveLength(3);
    expect(summary).toMatchObject({
      skipped: false,
      days: SHORTER_HISTORIES[1],
      from: addDays("2026-12-02", -(SHORTER_HISTORIES[1] - 1)),
    });
  });

  it("fails, without shortening, when a later run is refused", async () => {
    await run(new Date("2026-12-03T07:30:00Z"), fakeGoogle("2026-12-02"));
    const google = fakeGoogle("2026-12-03", "2026-12-31");
    await expect(run(new Date("2026-12-04T07:30:00Z"), google)).rejects.toThrow(
      "Business Profile API answered 400",
    );
    expect(google.urls).toHaveLength(1);
  });
});
