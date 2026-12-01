/**
 * What the Google page of `/admin` shows, worked out from the Search Console numbers. Pure
 * functions.
 * @module server/admin/google
 */
import { resolveRange } from "../analytics/range.js";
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
 * @returns {{ range: import("../analytics/range.js").DayRange, granularity: Granularity | null }}
 * The range ("Todo" starts on the first day of Search Console) and the grouping asked for with
 * `g`, or null to pick one for the days that have data.
 */
export function readGoogleRequest(query, now) {
  const asked = granularityOptions.find(([value]) => value === query.g);
  return {
    range: resolveRange(query, now, SEARCH_CONSOLE_START_DAY),
    granularity: asked ? asked[0] : null,
  };
}

/**
 * Adds up a value of the days of each bucket.
 * @param {import("../google/query.js").DayPoint[]} points - One point per day.
 * @param {"clicks" | "impressions"} field - What to add up.
 * @param {string[]} starts - The buckets, from `bucketStarts`.
 * @param {Granularity} granularity - How the buckets group the days.
 * @returns {number[]} One value per bucket, zero where no day has data.
 */
export function sumByBucket(points, field, starts, granularity) {
  /** @type {Map<string, number>} */
  const sums = new Map();
  for (const point of points) {
    const bucket = bucketOf(point.day, granularity);
    sums.set(bucket, (sums.get(bucket) ?? 0) + point[field]);
  }
  return starts.map((bucket) => sums.get(bucket) ?? 0);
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
  const buckets = bucketStarts(current.from, current.to, granularity);
  const previousBuckets = comparison
    ? bucketStarts(comparison.from, comparison.to, granularity)
    : null;

  /**
   * One series of the page.
   * @param {"clicks" | "impressions"} field - What to count.
   * @returns {Series} The series, with the previous period when it can be compared.
   */
  const series = (field) => ({
    buckets,
    values: sumByBucket(current.series, field, buckets, granularity),
    previousBuckets,
    previousValues:
      comparison && previousBuckets
        ? sumByBucket(comparison.series, field, previousBuckets, granularity)
        : null,
    previousTotal: comparison ? comparison.totals[field] : null,
    granularity,
  });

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

/**
 * Address that downloads a table of the Google page as CSV, for the range on screen.
 * @param {"series" | "queries" | "pages"} table - The table.
 * @param {{ from: string, to: string }} range - The range on screen.
 * @returns {string} The address of the export.
 */
export function googleCsvHref(table, range) {
  const query = new URLSearchParams({ table, from: range.from, to: range.to });
  return `/api/admin/google/export?${query.toString()}`;
}
