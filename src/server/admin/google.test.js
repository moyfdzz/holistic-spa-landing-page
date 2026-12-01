import { describe, expect, it } from "vitest";
import {
  buildGoogle,
  googleCsvHref,
  googlePageName,
  readGoogleRequest,
  sumByBucket,
  toGoogleBars,
} from "./google.js";

/**
 * @param {Partial<import("../google/query.js").Metrics>} [override] - What to change.
 * @returns {import("../google/query.js").Metrics} Metrics.
 */
const metrics = (override = {}) => ({
  clicks: 4,
  impressions: 200,
  ctr: 0.02,
  position: 7.26,
  ...override,
});

/** @type {import("../google/query.js").SearchConsoleResult} */
const result = {
  earliest: "2026-11-21",
  latest: "2026-11-29",
  current: {
    from: "2026-11-25",
    to: "2026-11-29",
    totals: metrics(),
    series: [
      { day: "2026-11-25", clicks: 1, impressions: 50 },
      { day: "2026-11-27", clicks: 3, impressions: 150 },
    ],
    queries: [
      {
        key: "masajes a domicilio",
        clicks: 1,
        impressions: 120,
        ctr: 1 / 120,
        position: 6.04,
      },
      { key: "spa", clicks: 0, impressions: 0, ctr: 0, position: null },
    ],
    pages: [
      {
        key: "https://www.masajesrelaxmty.com/contact",
        clicks: 2,
        impressions: 30,
        ctr: 2 / 30,
        position: 3,
      },
    ],
  },
  comparison: {
    from: "2026-11-20",
    to: "2026-11-24",
    totals: metrics({ clicks: 2, impressions: 100, ctr: 0.02, position: 9 }),
    series: [{ day: "2026-11-24", clicks: 2, impressions: 100 }],
  },
};

describe("readGoogleRequest", () => {
  const now = new Date("2026-12-01T18:00:00Z");

  it("starts Todo on the first day of Search Console, not of the site's tracker", () => {
    expect(readGoogleRequest({ range: "all" }, now).range.from).toBe(
      "2026-10-11",
    );
  });

  it("keeps the grouping asked for, and leaves it to the data otherwise", () => {
    expect(readGoogleRequest({ g: "week" }, now).granularity).toBe("week");
    expect(readGoogleRequest({ g: "hour" }, now).granularity).toBeNull();
  });
});

describe("sumByBucket", () => {
  it("adds up the days of each week, with zero for a week without data", () => {
    const points = [
      { day: "2026-11-23", clicks: 1, impressions: 5 },
      { day: "2026-11-29", clicks: 2, impressions: 7 },
    ];
    expect(
      sumByBucket(points, "impressions", ["2026-11-23", "2026-11-30"], "week"),
    ).toEqual([12, 0]);
  });
});

describe("googlePageName", () => {
  it("names the known pages and keeps the path of the others", () => {
    expect(googlePageName("https://www.masajesrelaxmty.com/")).toBe("Inicio");
    expect(googlePageName("https://www.masajesrelaxmty.com/en/contact")).toBe(
      "Contacto (en inglés)",
    );
    expect(googlePageName("https://www.masajesrelaxmty.com/otra")).toBe(
      "/otra",
    );
    expect(googlePageName("no es una dirección")).toBe("no es una dirección");
  });
});

describe("toGoogleBars", () => {
  it("measures the times shown, notes clicks and position, and leaves out empty rows", () => {
    const bars = toGoogleBars(result.current?.queries ?? [], (key) => key);
    expect(bars).toHaveLength(1);
    expect(bars[0]).toMatchObject({
      label: "masajes a domicilio",
      value: 120,
      share: 1,
      note: "1 clic · posición 6",
      cells: ["masajes a domicilio", "120", "1", "6"],
    });
  });
});

describe("buildGoogle", () => {
  it("builds the tiles with the change against the previous period", () => {
    const google = buildGoogle(result, null);
    expect(google.empty).toBe(false);
    expect(google.shown).toEqual({ from: "2026-11-25", to: "2026-11-29" });
    const byId = Object.fromEntries(
      google.tiles.map((tile) => [tile.id, tile]),
    );
    expect(byId.clicks).toMatchObject({ value: 4, previous: 2 });
    expect(byId.impressions).toMatchObject({ value: 200, previous: 100 });
    expect(byId.ctr).toMatchObject({ value: 2, previous: 2 });
    expect(byId.position).toMatchObject({
      value: 7.3,
      previous: 9,
      lowerIsBetter: true,
    });
  });

  it("puts the days on the chart, with zero on the days without searches", () => {
    const google = buildGoogle(result, null);
    expect(google.clicks?.granularity).toBe("day");
    expect(google.clicks?.values).toEqual([1, 0, 3, 0, 0]);
    expect(google.impressions?.previousValues).toEqual([0, 0, 0, 0, 100]);
    expect(google.impressions?.previousTotal).toBe(100);
  });

  it("has no change when the previous period cannot be compared", () => {
    const google = buildGoogle({ ...result, comparison: null }, "week");
    expect(google.tiles.every((tile) => tile.previous === undefined)).toBe(
      true,
    );
    expect(google.clicks?.granularity).toBe("week");
    expect(google.clicks?.previousValues).toBeNull();
  });

  it("says when the history is still filling", () => {
    expect(buildGoogle(result, null).historyComplete).toBe(false);
    expect(
      buildGoogle({ ...result, earliest: "2026-10-11" }, null).historyComplete,
    ).toBe(true);
  });

  it("is empty when no day of the range is imported", () => {
    const google = buildGoogle(
      { ...result, current: null, comparison: null },
      null,
    );
    expect(google).toMatchObject({
      empty: true,
      shown: null,
      tiles: [],
      through: "2026-11-29",
    });
  });
});

describe("googleCsvHref", () => {
  it("points to the Google export with the range on screen", () => {
    expect(
      googleCsvHref("queries", { from: "2026-11-01", to: "2026-11-30" }),
    ).toBe(
      "/api/admin/google/export?table=queries&from=2026-11-01&to=2026-11-30",
    );
  });
});
