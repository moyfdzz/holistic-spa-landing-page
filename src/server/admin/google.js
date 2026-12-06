/**
 * What the Google page of `/admin` shows, worked out from the Search Console and the Business
 * Profile (Google Maps listing) numbers. Pure functions.
 * @module server/admin/google
 */
import { resolveRange } from "../analytics/range.js";
import { BUSINESS_PROFILE_START_DAY } from "../google/business-profile-query.js";
import { SEARCH_CONSOLE_START_DAY } from "../google/import.js";
import { bucketOf, bucketStarts } from "./chart.js";
import { autoGranularity, granularityOptions } from "./overview.js";
import { formatCount, formatDecimal, formatPercent } from "./format.js";
import { pageName } from "./site.js";

/** @typedef {import("./chart.js").Granularity} Granularity */
/** @typedef {import("./overview.js").Tile & { lowerIsBetter?: boolean }} GoogleTile */

/**
 * Reads the address of the page.
 * @param {Record<string, string>} query - The query string as an object.
 * @param {Date} now - The current time.
 * @returns {{ range: import("../analytics/range.js").DayRange, granularity: Granularity | null, mapsGranularity: Granularity | null }}
 * The range ("Todo" starts on the first day of the Maps history, the oldest of the page) and the
 * grouping of each section, asked for with `g` (Search Console) and `gm` (Maps), or null to pick
 * one for the days that section has: the two can show different days.
 */
export function readGoogleRequest(query, now) {
  /**
   * @param {string | undefined} value - The parameter.
   * @returns {Granularity | null} The grouping, or null when it is not one.
   */
  const grouping = (value) => {
    const asked = granularityOptions.find(([option]) => option === value);
    return asked ? asked[0] : null;
  };
  return {
    range: resolveRange(query, now, BUSINESS_PROFILE_START_DAY),
    granularity: grouping(query.g),
    mapsGranularity: grouping(query.gm),
  };
}

/**
 * Adds up a value of the days of each bucket.
 * @template {{ day: string }} T
 * @param {T[]} points - One point per day.
 * @param {(point: T) => number} value - What to add up of each day.
 * @param {string[]} starts - The buckets, from `bucketStarts`.
 * @param {Granularity} granularity - How the buckets group the days.
 * @returns {number[]} One value per bucket, zero where no day has data.
 */
export function sumByBucket(points, value, starts, granularity) {
  /** @type {Map<string, number>} */
  const sums = new Map();
  for (const point of points) {
    const bucket = bucketOf(point.day, granularity);
    sums.set(bucket, (sums.get(bucket) ?? 0) + value(point));
  }
  return starts.map((bucket) => sums.get(bucket) ?? 0);
}

/**
 * Builds a series of a chart from one value of each day.
 * @template {{ day: string }} T
 * @param {{ from: string, to: string, series: T[] }} current - The period on screen.
 * @param {{ from: string, to: string, series: T[] } | null} comparison - The period before, or
 * null when it cannot be compared.
 * @param {(point: T) => number} value - What to add up of each day.
 * @param {Granularity} granularity - How to group the days.
 * @returns {Series} The series, with the previous period when it can be compared.
 */
export function toSeries(current, comparison, value, granularity) {
  const buckets = bucketStarts(current.from, current.to, granularity);
  const previousBuckets = comparison
    ? bucketStarts(comparison.from, comparison.to, granularity)
    : null;
  return {
    buckets,
    values: sumByBucket(current.series, value, buckets, granularity),
    previousBuckets,
    previousValues:
      comparison && previousBuckets
        ? sumByBucket(comparison.series, value, previousBuckets, granularity)
        : null,
    previousTotal: comparison
      ? comparison.series.reduce((sum, point) => sum + value(point), 0)
      : null,
    granularity,
  };
}

/**
 * Names a page of the site from the address Google gives.
 * @param {string} address - For example `https://www.masajesrelaxmty.com/contact`.
 * @returns {string} The name of the page, its path when it is not a known one, or the address
 * itself when it cannot be read.
 */
export function googlePageName(address) {
  try {
    return pageName(new URL(address).pathname);
  } catch {
    return address;
  }
}

/**
 * Writes an average position.
 * @param {number | null} position - The position, or null without impressions.
 * @returns {string} For example `7.3`, or `Sin datos`.
 */
const showPosition = (position) =>
  position === null ? "Sin datos" : formatDecimal(position);

/**
 * Rows of a list of searches or pages: the bar is the times the site was shown.
 * @param {import("../google/query.js").Entry[]} entries - The rows, most shown first.
 * @param {(key: string) => string} name - Names a key.
 * @returns {import("./site.js").BarRow[]} The bars.
 */
export function toGoogleBars(entries, name) {
  const longest = Math.max(0, ...entries.map((entry) => entry.impressions));
  return entries
    .filter((entry) => entry.impressions > 0)
    .map((entry) => {
      const label = name(entry.key);
      return {
        label,
        value: entry.impressions,
        display: formatCount(entry.impressions),
        share: longest > 0 ? entry.impressions / longest : 0,
        note: `${formatCount(entry.clicks)} ${entry.clicks === 1 ? "clic" : "clics"} · posición ${showPosition(entry.position)}`,
        cells: [
          label,
          formatCount(entry.impressions),
          formatCount(entry.clicks),
          showPosition(entry.position),
        ],
      };
    });
}

/**
 * @typedef {import("./overview.js").Overview["visits"]} Series
 */

/**
 * @typedef {object} GoogleOverview
 * @property {boolean} empty - None of the days of the range is imported yet.
 * @property {string | null} through - Newest imported day.
 * @property {string | null} historyFrom - Oldest imported day.
 * @property {boolean} historyComplete - The history reaches the first day of Search Console.
 * @property {{ from: string, to: string } | null} shown - The days shown: the range, cut to the imported days.
 * @property {GoogleTile[]} tiles - Clicks, impressions, click rate and position.
 * @property {Series | null} clicks - Clicks over time.
 * @property {Series | null} impressions - Impressions over time.
 * @property {import("./site.js").BarRow[]} queries - The searches that showed the site.
 * @property {import("./site.js").BarRow[]} pages - The pages Google showed.
 */

/**
 * Turns the Search Console numbers into what the page shows.
 * @param {import("../google/query.js").SearchConsoleResult} result - The numbers.
 * @param {Granularity | null} asked - The grouping asked for, or null to pick one.
 * @returns {GoogleOverview} The blocks of the page.
 */
export function buildGoogle(result, asked) {
  const { current, comparison, earliest, latest } = result;
  const base = {
    through: latest,
    historyFrom: earliest,
    historyComplete: earliest !== null && earliest <= SEARCH_CONSOLE_START_DAY,
  };
  if (!current) {
    return {
      ...base,
      empty: true,
      shown: null,
      tiles: [],
      clicks: null,
      impressions: null,
      queries: [],
      pages: [],
    };
  }
  const now = current.totals;
  const before = comparison?.totals;
  const granularity = asked ?? autoGranularity(current.from, current.to);

  /**
   * One series of the page.
   * @param {"clicks" | "impressions"} field - What to count.
   * @returns {Series} The series, with the previous period when it can be compared.
   */
  const series = (field) =>
    toSeries(current, comparison, (point) => point[field], granularity);

  const percent = (/** @type {number} */ ratio) =>
    Math.round(ratio * 1000) / 10;
  const position = (/** @type {number | null} */ value) =>
    value === null ? 0 : Math.round(value * 10) / 10;

  /** @type {GoogleTile[]} */
  const tiles = [
    {
      id: "clicks",
      label: "Clics desde Google",
      value: now.clicks,
      display: formatCount(now.clicks),
      previous: before?.clicks,
      note: "Veces que alguien abrió el sitio desde la búsqueda",
    },
    {
      id: "impressions",
      label: "Apariciones en Google",
      value: now.impressions,
      display: formatCount(now.impressions),
      previous: before?.impressions,
      note: "Veces que el sitio salió en los resultados",
    },
    {
      id: "ctr",
      label: "Porcentaje de clics",
      value: percent(now.ctr),
      display: formatPercent(now.ctr),
      previous: before ? percent(before.ctr) : undefined,
      note: "Clics por cada aparición",
    },
    {
      id: "position",
      label: "Posición promedio",
      value: position(now.position),
      display: showPosition(now.position),
      // A position cannot be compared with a period without impressions.
      previous:
        before && before.position !== null && now.position !== null
          ? position(before.position)
          : undefined,
      lowerIsBetter: true,
      note: "1 es el primer resultado: entre más bajo, mejor",
    },
  ];

  return {
    ...base,
    empty: false,
    shown: { from: current.from, to: current.to },
    tiles,
    clicks: series("clicks"),
    impressions: series("impressions"),
    queries: toGoogleBars(current.queries, (key) => key),
    pages: toGoogleBars(current.pages, googlePageName),
  };
}

/** @typedef {import("../google/business-profile-query.js").MapsDay} MapsDay */

/**
 * What a person did on the listing: calls, directions and visits to the website.
 * @param {Pick<MapsDay, "calls" | "directions" | "website">} day - A day or a total.
 * @returns {number} The actions together.
 */
export const mapsActions = (day) => day.calls + day.directions + day.website;

/** Where the listing was seen, with the names the page uses. */
const mapsPlaces = /** @type {const} */ ([
  ["mapsMobile", "Google Maps en celular"],
  ["mapsDesktop", "Google Maps en computadora"],
  ["searchMobile", "Búsqueda de Google en celular"],
  ["searchDesktop", "Búsqueda de Google en computadora"],
]);

/**
 * @typedef {object} MapsOverview
 * @property {boolean} empty - None of the days of the range is imported yet.
 * @property {string | null} through - Newest imported day.
 * @property {string | null} historyFrom - Oldest imported day.
 * @property {{ from: string, to: string } | null} shown - The days shown: the range, cut to the imported days.
 * @property {import("./overview.js").Tile[]} tiles - Views, calls, directions and website clicks.
 * @property {Series | null} views - Views of the listing over time.
 * @property {Series | null} actions - Calls, directions and website clicks together over time.
 * @property {import("./site.js").BarRow[]} places - Where the listing was seen.
 */

/**
 * Turns the Business Profile numbers into the Maps section of the page.
 * @param {import("../google/business-profile-query.js").BusinessProfileResult} result - The numbers.
 * @param {Granularity | null} asked - The grouping asked for, or null to pick one.
 * @returns {MapsOverview} The blocks of the section.
 */
export function buildMaps(result, asked) {
  const { current, comparison, earliest, latest } = result;
  const base = { through: latest, historyFrom: earliest };
  if (!current) {
    return {
      ...base,
      empty: true,
      shown: null,
      tiles: [],
      views: null,
      actions: null,
      places: [],
    };
  }
  const now = current.totals;
  const before = comparison?.totals;
  const granularity = asked ?? autoGranularity(current.from, current.to);

  /** @type {import("./overview.js").Tile[]} */
  const tiles = [
    {
      id: "views",
      label: "Vistas de la ficha",
      value: now.views,
      display: formatCount(now.views),
      previous: before?.views,
      note: "Veces que la ficha salió en Google Maps o en la búsqueda",
    },
    {
      id: "calls",
      label: "Llamadas",
      value: now.calls,
      display: formatCount(now.calls),
      previous: before?.calls,
      note: "Veces que alguien tocó «Llamar» en la ficha",
    },
    {
      id: "directions",
      label: "Cómo llegar",
      value: now.directions,
      display: formatCount(now.directions),
      previous: before?.directions,
      note: "Veces que alguien pidió la ruta",
    },
    {
      id: "website",
      label: "Clics al sitio web",
      value: now.website,
      display: formatCount(now.website),
      previous: before?.website,
      note: "Veces que alguien abrió el sitio desde la ficha",
    },
  ];

  const widest = Math.max(0, ...mapsPlaces.map(([field]) => now[field]));
  /** @type {import("./site.js").BarRow[]} */
  const places = mapsPlaces
    .map(([field, label]) => ({ label, value: now[field] }))
    .filter((place) => place.value > 0)
    .sort((a, b) => b.value - a.value)
    .map(({ label, value }) => {
      const share = formatPercent(now.views > 0 ? value / now.views : 0);
      return {
        label,
        value,
        display: formatCount(value),
        share: widest > 0 ? value / widest : 0,
        note: `${share} de las vistas`,
        cells: [label, formatCount(value), share],
      };
    });

  return {
    ...base,
    empty: false,
    shown: { from: current.from, to: current.to },
    tiles,
    views: toSeries(current, comparison, (day) => day.views, granularity),
    actions: toSeries(current, comparison, mapsActions, granularity),
    places,
  };
}

/**
 * Address that downloads a table of the Google page as CSV, for the range on screen.
 * @param {"series" | "queries" | "pages" | "maps"} table - The table.
 * @param {{ from: string, to: string }} range - The range on screen.
 * @returns {string} The address of the export.
 */
export function googleCsvHref(table, range) {
  const query = new URLSearchParams({ table, from: range.from, to: range.to });
  return `/api/admin/google/export?${query.toString()}`;
}
