// @vitest-environment node
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addDays } from "../analytics/visitor.js";
import { businessProfileDaily } from "../db/schema.js";
import { DAILY_METRICS } from "./business-profile.js";
import {
  queryBusinessProfile,
  readMapsDays,
  sumMapsDays,
} from "./business-profile-query.js";
import { upsertBusinessProfileRows } from "./store.js";

const migrationsFolder = fileURLToPath(
  new URL("../../../drizzle", import.meta.url),
);

/** The numbers every imported day of these tests has, with Google's metric names. */
const DAY = {
  BUSINESS_IMPRESSIONS_MOBILE_MAPS: 30,
  BUSINESS_IMPRESSIONS_DESKTOP_MAPS: 5,
  BUSINESS_IMPRESSIONS_MOBILE_SEARCH: 10,
  BUSINESS_IMPRESSIONS_DESKTOP_SEARCH: 4,
  CALL_CLICKS: 2,
  WEBSITE_CLICKS: 3,
  BUSINESS_DIRECTION_REQUESTS: 1,
  MESSAGING_CLICKS: 0,
};

describe("Business Profile queries (in-memory Postgres)", () => {
  const db = drizzle(new PGlite());

  /**
   * Imports every day of a range, one row per metric, as the nightly import does.
   * @param {string} from - First day.
   * @param {string} to - Last day.
   * @param {Partial<typeof DAY>} [override] - What to change on each day.
   */
  const importDays = async (from, to, override = {}) => {
    const values = { ...DAY, ...override };
    const rows = [];
    for (let day = from; day <= to; day = addDays(day, 1))
      for (const metric of DAILY_METRICS)
        rows.push({ day, metric, value: values[metric] });
    await upsertBusinessProfileRows(db, rows);
  };

  beforeAll(async () => {
    await migrate(db, { migrationsFolder });
  });

  beforeEach(async () => {
    await db.delete(businessProfileDaily);
  });

  it("has nothing to show before the first import", async () => {
    expect(
      await queryBusinessProfile(db, { from: "2026-11-01", to: "2026-11-30" }),
    ).toEqual({
      earliest: null,
      latest: null,
      current: null,
      comparison: null,
    });
  });

  it("has nothing to show when the range is after the newest imported day", async () => {
    await importDays("2026-11-20", "2026-11-22");
    const result = await queryBusinessProfile(db, {
      from: "2026-11-25",
      to: "2026-11-30",
    });
    expect(result.current).toBeNull();
    expect(result.latest).toBe("2026-11-22");
    expect(result.earliest).toBe("2026-11-20");
  });

  it("turns the metrics of each day into one row with short names", async () => {
    await importDays("2026-11-21", "2026-11-21");
    expect(await readMapsDays(db, "2026-11-21", "2026-11-21")).toEqual([
      {
        day: "2026-11-21",
        views: 49,
        mapsMobile: 30,
        mapsDesktop: 5,
        searchMobile: 10,
        searchDesktop: 4,
        calls: 2,
        directions: 1,
        website: 3,
        messaging: 0,
      },
    ]);
  });

  it("cuts the range to the imported days and adds up the totals", async () => {
    await importDays("2026-11-21", "2026-11-22");
    await importDays("2026-11-23", "2026-11-23", { CALL_CLICKS: 0 });
    const result = await queryBusinessProfile(db, {
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(result.current?.from).toBe("2026-11-21");
    expect(result.current?.to).toBe("2026-11-23");
    expect(result.current?.series).toHaveLength(3);
    expect(result.current?.totals).toMatchObject({
      views: 147,
      calls: 4,
      directions: 3,
      website: 9,
    });
    // The previous period would start before the history: no comparison.
    expect(result.comparison).toBeNull();
  });

  it("compares with the previous period only when all of its days are imported", async () => {
    await importDays("2026-11-01", "2026-11-10");
    const full = await queryBusinessProfile(db, {
      from: "2026-11-06",
      to: "2026-11-10",
    });
    expect(full.comparison?.from).toBe("2026-11-01");
    expect(full.comparison?.to).toBe("2026-11-05");
    expect(full.comparison?.totals.calls).toBe(10);
    expect(full.comparison?.series).toHaveLength(5);

    const partial = await queryBusinessProfile(db, {
      from: "2026-11-05",
      to: "2026-11-10",
    });
    expect(partial.comparison).toBeNull();
  });
});

describe("sumMapsDays", () => {
  it("is all zeros without days", () => {
    expect(Object.values(sumMapsDays([])).every((value) => value === 0)).toBe(
      true,
    );
  });
});
