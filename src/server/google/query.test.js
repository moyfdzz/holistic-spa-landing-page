// @vitest-environment node
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addDays } from "../analytics/visitor.js";
import { searchConsoleDaily, searchConsoleTotals } from "../db/schema.js";
import {
  parseSearchConsoleRange,
  querySearchConsole,
  readSearchConsoleTable,
} from "./query.js";
import { replaceSearchConsoleDay } from "./store.js";

const migrationsFolder = fileURLToPath(
  new URL("../../../drizzle", import.meta.url),
);

const HOME = "https://www.masajesrelaxmty.com/";
const CONTACT = "https://www.masajesrelaxmty.com/contact";

/**
 * @param {string} day - The day.
 * @param {Partial<import("./search-console.js").DetailRow>} [override] - What to change.
 * @returns {import("./search-console.js").DetailRow} A detail row.
 */
const detail = (day, override = {}) => ({
  day,
  query: "masajes a domicilio",
  page: HOME,
  country: "mex",
  device: "MOBILE",
  clicks: 1,
  impressions: 10,
  ctr: 0.1,
  position: 5,
  ...override,
});

describe("Search Console queries (in-memory Postgres)", () => {
  const db = drizzle(new PGlite());

  /**
   * Imports every day of a range with the same totals and one detail row.
   * @param {string} from - First day.
   * @param {string} to - Last day.
   * @param {{ clicks: number, impressions: number, position: number }} totals - The totals of each day.
   */
  const importDays = async (from, to, totals) => {
    for (let day = from; day <= to; day = addDays(day, 1)) {
      await replaceSearchConsoleDay(
        db,
        day,
        { ...totals, ctr: totals.clicks / totals.impressions },
        [detail(day)],
      );
    }
  };

  beforeAll(async () => {
    await migrate(db, { migrationsFolder });
  });

  beforeEach(async () => {
    await db.delete(searchConsoleDaily);
    await db.delete(searchConsoleTotals);
  });

  it("has nothing to show before the first import", async () => {
    const result = await querySearchConsole(db, {
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(result).toEqual({
      earliest: null,
      latest: null,
      current: null,
      comparison: null,
    });
  });

  it("has nothing to show when the range is after the newest imported day", async () => {
    await importDays("2026-11-20", "2026-11-22", {
      clicks: 1,
      impressions: 10,
      position: 5,
    });
    const result = await querySearchConsole(db, {
      from: "2026-11-25",
      to: "2026-11-30",
    });
    expect(result.current).toBeNull();
    expect(result.latest).toBe("2026-11-22");
  });

  it("cuts the range to the imported days and adds up the totals", async () => {
    await replaceSearchConsoleDay(
      db,
      "2026-11-21",
      { clicks: 2, impressions: 100, ctr: 0.02, position: 4 },
      [detail("2026-11-21")],
    );
    await replaceSearchConsoleDay(
      db,
      "2026-11-22",
      { clicks: 1, impressions: 300, ctr: 0.0033, position: 8 },
      [detail("2026-11-22")],
    );
    const result = await querySearchConsole(db, {
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(result.current?.from).toBe("2026-11-21");
    expect(result.current?.to).toBe("2026-11-22");
    expect(result.current?.totals.clicks).toBe(3);
    expect(result.current?.totals.impressions).toBe(400);
    expect(result.current?.totals.ctr).toBeCloseTo(3 / 400);
    // Weighted by impressions: (4 * 100 + 8 * 300) / 400.
    expect(result.current?.totals.position).toBeCloseTo(7);
    expect(result.current?.series).toEqual([
      { day: "2026-11-21", clicks: 2, impressions: 100 },
      { day: "2026-11-22", clicks: 1, impressions: 300 },
    ]);
    // The previous period would start before the history: no comparison.
    expect(result.comparison).toBeNull();
  });

  it("compares with the previous period only when all of its days are imported", async () => {
    await importDays("2026-11-01", "2026-11-10", {
      clicks: 1,
      impressions: 10,
      position: 5,
    });
    const full = await querySearchConsole(db, {
      from: "2026-11-06",
      to: "2026-11-10",
    });
    expect(full.comparison?.from).toBe("2026-11-01");
    expect(full.comparison?.to).toBe("2026-11-05");
    expect(full.comparison?.totals.clicks).toBe(5);
    expect(full.comparison?.series).toHaveLength(5);

    const partial = await querySearchConsole(db, {
      from: "2026-11-05",
      to: "2026-11-10",
    });
    expect(partial.comparison).toBeNull();
  });

  it("lists the searches and the pages, most shown first", async () => {
    await replaceSearchConsoleDay(
      db,
      "2026-11-21",
      { clicks: 3, impressions: 70, ctr: 0.04, position: 6 },
      [
        detail("2026-11-21", {
          query: "masaje relajante monterrey",
          clicks: 0,
          impressions: 40,
          position: 9,
        }),
        detail("2026-11-21", { clicks: 2, impressions: 20, position: 3 }),
        detail("2026-11-21", {
          device: "DESKTOP",
          page: CONTACT,
          clicks: 1,
          impressions: 10,
          position: 6,
        }),
      ],
    );
    const result = await querySearchConsole(db, {
      from: "2026-11-21",
      to: "2026-11-21",
    });
    expect(result.current?.queries.map((entry) => entry.key)).toEqual([
      "masaje relajante monterrey",
      "masajes a domicilio",
    ]);
    const home = result.current?.queries[1];
    expect(home?.clicks).toBe(3);
    expect(home?.impressions).toBe(30);
    // (3 * 20 + 6 * 10) / 30.
    expect(home?.position).toBeCloseTo(4);
    expect(result.current?.pages.map((entry) => entry.key)).toEqual([
      HOME,
      CONTACT,
    ]);
  });

  it("reads whole tables for the CSV download", async () => {
    await importDays("2026-11-21", "2026-11-22", {
      clicks: 1,
      impressions: 10,
      position: 5,
    });
    const range = { from: "2026-11-21", to: "2026-11-22" };
    const series = await readSearchConsoleTable(db, range, "series");
    expect(series.map((row) => row.key)).toEqual(["2026-11-21", "2026-11-22"]);
    expect(series[0].position).toBeCloseTo(5);
    const queries = await readSearchConsoleTable(db, range, "queries");
    expect(queries).toHaveLength(1);
    expect(queries[0].impressions).toBe(20);
    const pages = await readSearchConsoleTable(db, range, "pages");
    expect(pages[0].key).toBe(HOME);
  });
});

describe("parseSearchConsoleRange", () => {
  const now = new Date("2026-12-01T18:00:00Z");

  it("puts the range in order and cuts it at today and at the first day of Search Console", () => {
    expect(
      parseSearchConsoleRange({ from: "2026-12-20", to: "2026-09-01" }, now),
    ).toEqual({ ok: true, range: { from: "2026-10-11", to: "2026-12-01" } });
  });

  it("cuts at another first day when it is given one", () => {
    expect(
      parseSearchConsoleRange(
        { from: "2025-01-01", to: "2026-11-30" },
        now,
        "2025-06-14",
      ),
    ).toEqual({ ok: true, range: { from: "2025-06-14", to: "2026-11-30" } });
  });

  it("refuses a range that is not made of days", () => {
    const parsed = parseSearchConsoleRange({ from: "ayer", to: "hoy" }, now);
    expect(parsed.ok).toBe(false);
  });
});
