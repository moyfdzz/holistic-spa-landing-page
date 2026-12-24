// @vitest-environment node
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { analyticsEvents, analyticsSalts } from "../db/schema.js";
import { MAX_BODY_BYTES, receiveEvent } from "./receive.js";

const migrationsFolder = fileURLToPath(
  new URL("../../../drizzle", import.meta.url),
);

const siteHost = "www.masajesrelaxmty.com";
const now = new Date("2026-10-29T18:00:00Z");

/**
 * @param {unknown} body - The body, sent as JSON unless it is already text.
 * @returns {Request} A request like the tracker's.
 */
function request(body) {
  return new Request(`https://${siteHost}/api/collect`, {
    method: "POST",
    headers: {
      origin: `https://${siteHost}`,
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "cf-connecting-ip": "203.0.113.7",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const engagement = {
  type: "engagement",
  path: "/",
  locale: "es",
  props: { seconds: 12, scroll: 50 },
};

describe("receiveEvent (in-memory Postgres)", () => {
  const db = drizzle(new PGlite());
  const getDb = vi.fn(() => db);
  const options = { getDb, siteHost, now };

  beforeAll(async () => {
    await migrate(db, { migrationsFolder });
  });

  beforeEach(async () => {
    getDb.mockClear();
    await db.delete(analyticsEvents);
    await db.delete(analyticsSalts);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stores a valid event and answers 204", async () => {
    const response = await receiveEvent(request(engagement), options);
    expect(response.status).toBe(204);
    const stored = await db.select().from(analyticsEvents);
    expect(stored).toHaveLength(1);
    expect(stored[0].props).toEqual({ seconds: 12, scroll: 50 });
  });

  it("answers 400 to a number out of range and stores nothing", async () => {
    for (const props of [
      { seconds: 1e300 },
      { seconds: 86401 },
      { seconds: -1 },
      { seconds: 5, scroll: 1000 },
    ]) {
      const response = await receiveEvent(
        request({ ...engagement, props }),
        options,
      );
      expect(response.status, JSON.stringify(props)).toBe(400);
    }
    expect(await db.select().from(analyticsEvents)).toEqual([]);
    // Not even the salt of the day was asked for.
    expect(getDb).not.toHaveBeenCalled();
  });

  it("answers 400 to a body that is not JSON and 413 to a large one", async () => {
    expect((await receiveEvent(request("{"), options)).status).toBe(400);
    const large = "x".repeat(MAX_BODY_BYTES + 1);
    expect((await receiveEvent(request(large), options)).status).toBe(413);
    // Fewer characters than the limit, but more bytes.
    const wide = "\u20ac".repeat(MAX_BODY_BYTES / 2);
    expect((await receiveEvent(request(wide), options)).status).toBe(413);
    expect(getDb).not.toHaveBeenCalled();
  });

  it("answers 500 and logs the kind of error, not its message, when storing fails", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = Object.assign(
      new Error("connection to secret-host refused for v=12"),
      { code: "ECONNREFUSED" },
    );
    const response = await receiveEvent(request(engagement), {
      ...options,
      getDb: () => {
        throw failure;
      },
    });
    expect(response.status).toBe(500);
    expect(logged).toHaveBeenCalledTimes(1);
    expect(logged.mock.calls[0]).toEqual([
      "collect failed:",
      "Error (ECONNREFUSED)",
    ]);
  });
});
