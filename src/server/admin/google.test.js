import { describe, expect, it } from "vitest";
import { sumMapsDays } from "../google/business-profile-query.js";
import {
  buildGoogle,
  buildMaps,
  googleCsvHref,
  googlePageName,
  mapsActions,
  readGoogleRequest,
  sumByBucket,
  toGoogleBars,
  toSeries,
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

  it("starts Todo on the first day of the Maps history, the oldest data of the page", () => {
    expect(readGoogleRequest({ range: "all" }, now).range.from).toBe(
      "2025-06-14",
    );
  });

  it("keeps the grouping asked for, and leaves it to the data otherwise", () => {
    expect(readGoogleRequest({ g: "week" }, now).granularity).toBe("week");
    expect(readGoogleRequest({ g: "hour" }, now).granularity).toBeNull();
  });

  it("reads the grouping of the Maps section apart, with gm", () => {
    const request = readGoogleRequest({ g: "day", gm: "month" }, now);
    expect(request.granularity).toBe("day");
    expect(request.mapsGranularity).toBe("month");
    expect(readGoogleRequest({ g: "day" }, now).mapsGranularity).toBeNull();
  });
});

describe("sumByBucket", () => {
  it("adds up the days of each week, with zero for a week without data", () => {
    const points = [
      { day: "2026-11-23", clicks: 1, impressions: 5 },
      { day: "2026-11-29", clicks: 2, impressions: 7 },
    ];
    expect(
      sumByBucket(
        points,
        (point) => point.impressions,
        ["2026-11-23", "2026-11-30"],
        "week",
      ),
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
    expect(
      googleCsvHref("maps", { from: "2025-06-14", to: "2026-12-04" }),
    ).toBe("/api/admin/google/export?table=maps&from=2025-06-14&to=2026-12-04");
  });
});

/**
 * @param {string} day - The day.
 * @param {Partial<import("../google/business-profile-query.js").MapsDay>} [override] - What to change.
 * @returns {import("../google/business-profile-query.js").MapsDay} A day of Maps numbers.
 */
const mapsDay = (day, override = {}) => {
  const base = {
    mapsMobile: 30,
    mapsDesktop: 5,
    searchMobile: 10,
    searchDesktop: 5,
    calls: 2,
    directions: 1,
    website: 3,
    messaging: 0,
    ...override,
  };
  return {
    day,
    ...base,
    views:
      base.mapsMobile +
      base.mapsDesktop +
      base.searchMobile +
      base.searchDesktop,
  };
};

/** @type {import("../google/business-profile-query.js").BusinessProfileResult} */
const mapsResult = {
  earliest: "2025-06-14",
  latest: "2026-12-03",
  current: {
    from: "2026-12-01",
    to: "2026-12-03",
    totals: sumMapsDays([mapsDay("2026-12-01"), mapsDay("2026-12-03")]),
    series: [mapsDay("2026-12-01"), mapsDay("2026-12-03")],
  },
  comparison: {
    from: "2026-11-28",
    to: "2026-11-30",
    totals: sumMapsDays([mapsDay("2026-11-29", { calls: 0 })]),
    series: [mapsDay("2026-11-29", { calls: 0 })],
  },
};

describe("mapsActions", () => {
  it("adds up calls, directions and website clicks, not the messages", () => {
    expect(mapsActions(mapsDay("2026-12-01", { messaging: 9 }))).toBe(6);
  });
});

describe("toSeries", () => {
  it("adds up any value of the days, with the previous period and its total", () => {
    const series = toSeries(
      {
        from: "2026-12-01",
        to: "2026-12-02",
        series: [{ day: "2026-12-02", n: 4 }],
      },
      {
        from: "2026-11-29",
        to: "2026-11-30",
        series: [
          { day: "2026-11-29", n: 1 },
          { day: "2026-11-30", n: 2 },
        ],
      },
      (point) => point.n,
      "day",
    );
    expect(series.values).toEqual([0, 4]);
    expect(series.previousValues).toEqual([1, 2]);
    expect(series.previousTotal).toBe(3);
  });
});

describe("buildMaps", () => {
  it("builds the four tiles with the change against the previous period", () => {
    const maps = buildMaps(mapsResult, null);
    expect(maps.empty).toBe(false);
    expect(maps.shown).toEqual({ from: "2026-12-01", to: "2026-12-03" });
    const byId = Object.fromEntries(maps.tiles.map((tile) => [tile.id, tile]));
    expect(Object.keys(byId)).toEqual([
      "views",
      "calls",
      "directions",
      "website",
    ]);
    expect(byId.views).toMatchObject({ value: 100, previous: 50 });
    expect(byId.calls).toMatchObject({ value: 4, previous: 0 });
    expect(byId.directions).toMatchObject({ value: 2, previous: 1 });
    expect(byId.website).toMatchObject({ value: 6, previous: 3 });
  });

  it("charts the views and the actions per day, with zero on a day without a row", () => {
    const maps = buildMaps(mapsResult, null);
    expect(maps.views?.values).toEqual([50, 0, 50]);
    expect(maps.actions?.values).toEqual([6, 0, 6]);
    expect(maps.actions?.previousValues).toEqual([0, 4, 0]);
    expect(maps.actions?.previousTotal).toBe(4);
  });

  it("lists where the listing was seen, most seen first, with its share of the views", () => {
    const maps = buildMaps(mapsResult, null);
    expect(maps.places.map((place) => place.label)).toEqual([
      "Google Maps en celular",
      "Búsqueda de Google en celular",
      "Google Maps en computadora",
      "Búsqueda de Google en computadora",
    ]);
    expect(maps.places[0]).toMatchObject({ value: 60, share: 1 });
    expect(maps.places[0].cells).toEqual([
      "Google Maps en celular",
      "60",
      expect.stringContaining("60"),
    ]);
  });

  it("leaves out the places nobody saw it from", () => {
    const quiet = mapsDay("2026-12-01", { mapsDesktop: 0, searchDesktop: 0 });
    const maps = buildMaps(
      {
        ...mapsResult,
        current: {
          from: "2026-12-01",
          to: "2026-12-01",
          totals: sumMapsDays([quiet]),
          series: [quiet],
        },
      },
      null,
    );
    expect(maps.places).toHaveLength(2);
  });

  it("has no change when the previous period cannot be compared", () => {
    const maps = buildMaps({ ...mapsResult, comparison: null }, "week");
    expect(maps.tiles.every((tile) => tile.previous === undefined)).toBe(true);
    expect(maps.views?.granularity).toBe("week");
    expect(maps.views?.previousValues).toBeNull();
  });

  it("is empty when no day of the range is imported, and still says which days there are", () => {
    const maps = buildMaps(
      { ...mapsResult, current: null, comparison: null },
      null,
    );
    expect(maps).toMatchObject({
      empty: true,
      shown: null,
      tiles: [],
      places: [],
      through: "2026-12-03",
      historyFrom: "2025-06-14",
    });
  });
});
