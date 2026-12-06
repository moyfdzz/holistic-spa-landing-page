/**
 * Reads the imported Search Console numbers for the Google page of `/admin`.
 * @module server/google/query
 */
import { sql } from "drizzle-orm";
import { analyticsQuerySchema, MAX_RANGE_DAYS } from "../analytics/query.js";
import { daysBetween } from "../analytics/range.js";
import { addDays, dayKey } from "../analytics/visitor.js";
import { SEARCH_CONSOLE_START_DAY } from "./import.js";
import { importedRange } from "./store.js";

/** @typedef {import("./store.js").Db} Db */

/** How many searches and pages the page lists. */
export const TOP_LIMIT = 20;

/** Most rows one CSV download has. */
export const MAX_EXPORT_ROWS = 10000;

/** The tables that can be downloaded as CSV. */
export const searchConsoleTables = /** @type {const} */ ([
  "series",
  "queries",
  "pages",
]);

/**
 * @typedef {object} Metrics
 * @property {number} clicks - Clicks from Google to the site.
 * @property {number} impressions - Times the site was shown in the results.
 * @property {number} ctr - Clicks per impression, from 0 to 1.
 * @property {number | null} position - Average position, weighted by impressions; null without impressions.
 */

/**
 * @typedef {object} DayPoint
 * @property {string} day - The day, `YYYY-MM-DD`.
 * @property {number} clicks - Clicks of the day.
 * @property {number} impressions - Impressions of the day.
 */

/**
 * @typedef {Metrics & { key: string }} Entry
 */

/**
 * @typedef {object} Period
 * @property {string} from - First day, included.
 * @property {string} to - Last day, included.
 * @property {Metrics} totals - The totals as Search Console shows them (anonymized searches included).
 * @property {DayPoint[]} series - One point per imported day.
 */

/**
 * @typedef {object} SearchConsoleResult
 * @property {string | null} earliest - Oldest imported day, or null before the first import.
 * @property {string | null} latest - Newest imported day.
 * @property {(Period & { queries: Entry[], pages: Entry[] }) | null} current - The asked range,
 * cut to the imported days; null when none of its days is imported.
 * @property {Period | null} comparison - The period just before, with the same length, only when
 * all of its days are imported (otherwise the change would be wrong).
 */

/**
 * Gets the rows out of a query result, whatever the database driver.
 * @param {unknown} result - What `db.execute` returned.
 * @returns {Record<string, unknown>[]} The rows.
 */
function rowsOf(result) {
  const rows = /** @type {{ rows?: unknown }} */ (result).rows ?? result;
  return Array.isArray(rows) ? rows : [];
}

/**
 * Builds the metrics from the sums of a group of rows.
 * @param {Record<string, unknown> | undefined} row - A row with `clicks`, `impressions` and `weighted` (position times impressions).
 * @returns {Metrics} The metrics.
 */
function toMetrics(row) {
  const clicks = Number(row?.clicks ?? 0);
  const impressions = Number(row?.impressions ?? 0);
  const weighted = Number(row?.weighted ?? 0);
  return {
    clicks,
    impressions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    position: impressions > 0 ? weighted / impressions : null,
  };
}

/**
 * Totals of a range, from the table with the totals of each day.
 * @param {Db} db - The database.
 * @param {string} from - First day.
 * @param {string} to - Last day.
 * @returns {Promise<Metrics>} The totals.
 */
async function readTotals(db, from, to) {
  const result = await db.execute(sql`
    select
      coalesce(sum(clicks), 0)::int as clicks,
      coalesce(sum(impressions), 0)::int as impressions,
      coalesce(sum(position * impressions), 0)::float8 as weighted
    from search_console_totals
    where day between ${from}::date and ${to}::date
  `);
  return toMetrics(rowsOf(result)[0]);
}

/**
 * Clicks and impressions of each day of a range.
 * @param {Db} db - The database.
 * @param {string} from - First day.
 * @param {string} to - Last day.
 * @returns {Promise<DayPoint[]>} One point per imported day, oldest first.
 */
export async function readDays(db, from, to) {
  const result = await db.execute(sql`
    select day::text as day, clicks, impressions
    from search_console_totals
    where day between ${from}::date and ${to}::date
    order by day
  `);
  return rowsOf(result).map((row) => ({
    day: String(row.day),
    clicks: Number(row.clicks ?? 0),
    impressions: Number(row.impressions ?? 0),
  }));
}

/**
 * The searches or the pages of a range, most shown first (then most clicked): a small site has
 * few clicks, so the times it was shown say more.
 * @param {Db} db - The database.
 * @param {"query" | "page"} column - What to group by.
 * @param {string} from - First day.
 * @param {string} to - Last day.
 * @param {number} limit - The most rows to return.
 * @returns {Promise<Entry[]>} The rows. Google leaves out the anonymized searches here.
 */
export async function readTop(db, column, from, to, limit) {
  const group = column === "query" ? sql`query` : sql`page`;
  const result = await db.execute(sql`
    select
      ${group} as key,
      sum(clicks)::int as clicks,
      sum(impressions)::int as impressions,
      sum(position * impressions)::float8 as weighted
    from search_console_daily
    where day between ${from}::date and ${to}::date
    group by ${group}
    order by impressions desc, clicks desc, key
    limit ${limit}
  `);
  return rowsOf(result).map((row) => ({
    key: String(row.key),
    ...toMetrics(row),
  }));
}

/**
 * Reads what the Google page shows for a range.
 * @param {Db} db - The database.
 * @param {{ from: string, to: string }} range - The range asked for.
 * @returns {Promise<SearchConsoleResult>} The numbers.
 */
export async function querySearchConsole(db, range) {
  const { earliest, latest } = await importedRange(db);
  if (
    earliest === null ||
    latest === null ||
    latest < range.from ||
    earliest > range.to
  ) {
    return { earliest, latest, current: null, comparison: null };
  }
  // Google gives each day two or three days late, and the history fills a few days per night:
  // only the imported days are shown, so a missing day never looks like a day without searches.
  const from = range.from < earliest ? earliest : range.from;
  const to = range.to > latest ? latest : range.to;
  const length = daysBetween(from, to);
  const previous = { from: addDays(from, -length), to: addDays(from, -1) };
  const comparable = previous.from >= earliest;

  const [totals, series, queries, pages, previousTotals, previousSeries] =
    await Promise.all([
      readTotals(db, from, to),
      readDays(db, from, to),
      readTop(db, "query", from, to, TOP_LIMIT),
      readTop(db, "page", from, to, TOP_LIMIT),
      comparable ? readTotals(db, previous.from, previous.to) : null,
      comparable ? readDays(db, previous.from, previous.to) : null,
    ]);
  return {
    earliest,
    latest,
    current: { from, to, totals, series, queries, pages },
    comparison:
      previousTotals && previousSeries
        ? { ...previous, totals: previousTotals, series: previousSeries }
        : null,
  };
}

/**
 * Reads one table of the Google page whole, for a CSV download.
 * @param {Db} db - The database.
 * @param {{ from: string, to: string }} range - The range.
 * @param {typeof searchConsoleTables[number]} table - `series` (the totals of each day),
 * `queries` or `pages`.
 * @returns {Promise<Array<Metrics & { key: string }>>} The rows; for `series` the key is the day.
 */
export async function readSearchConsoleTable(db, range, table) {
  if (table !== "series")
    return readTop(
      db,
      table === "queries" ? "query" : "page",
      range.from,
      range.to,
      MAX_EXPORT_ROWS,
    );
  const result = await db.execute(sql`
    select day::text as key, clicks, impressions, position * impressions as weighted
    from search_console_totals
    where day between ${range.from}::date and ${range.to}::date
    order by day
    limit ${MAX_EXPORT_ROWS}
  `);
  return rowsOf(result).map((row) => ({
    key: String(row.key),
    ...toMetrics(row),
  }));
}

/**
 * Validates the range of a CSV download and puts it in order, like the site's export does:
 * `from` and `to` are swapped when reversed, `to` is cut at today and `from` at the first day
 * of the data.
 * @param {unknown} params - The query string as an object.
 * @param {Date} now - The current time.
 * @param {string} [firstDay] - First day of the data: Search Console by default.
 * @returns {{ ok: true, range: { from: string, to: string } } | { ok: false, error: string }} The range, or a short error.
 */
export function parseSearchConsoleRange(
  params,
  now,
  firstDay = SEARCH_CONSOLE_START_DAY,
) {
  const parsed = analyticsQuerySchema.safeParse(params);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error: `Invalid ${issue.path.join(".") || "query"}: ${issue.message}`,
    };
  }
  const { from, to } = parsed.data;
  const today = dayKey(now);
  let start = from <= to ? from : to;
  let end = from <= to ? to : from;
  if (end > today) end = today;
  if (start < firstDay) start = firstDay;
  if (start > end) start = end;
  if (daysBetween(start, end) > MAX_RANGE_DAYS)
    return {
      ok: false,
      error: `The range is longer than ${MAX_RANGE_DAYS} days`,
    };
  return { ok: true, range: { from: start, to: end } };
}
