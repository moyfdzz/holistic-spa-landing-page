/**
 * Reads the imported Business Profile (Google Maps listing) numbers for the Google page of
 * `/admin`.
 * @module server/google/business-profile-query
 */
import { sql } from "drizzle-orm";
import { daysBetween } from "../analytics/range.js";
import { addDays } from "../analytics/visitor.js";
import { MAX_EXPORT_ROWS } from "./query.js";

/** @typedef {import("./store.js").Db} Db */

/**
 * First day of the Business Profile history. The first import (2026-12-06) got the whole 540
 * days Google offers and reached back to here; Google keeps about 18 months, so no older day
 * will ever be imported. "Todo" of the Google page starts here.
 */
export const BUSINESS_PROFILE_START_DAY = "2025-06-14";

/**
 * The numbers of one day, with Google's metrics under short names. `views` adds up the four
 * kinds of impressions: Maps and Search, on phones and on computers.
 * @typedef {object} MapsDay
 * @property {string} day - The day, `YYYY-MM-DD`.
 * @property {number} views - Times the listing was shown, all four kinds together.
 * @property {number} mapsMobile - Shown in Google Maps on a phone.
 * @property {number} mapsDesktop - Shown in Google Maps on a computer.
 * @property {number} searchMobile - Shown in Google Search on a phone.
 * @property {number} searchDesktop - Shown in Google Search on a computer.
 * @property {number} calls - Taps on the call button.
 * @property {number} directions - Requests for directions.
 * @property {number} website - Clicks to the website.
 * @property {number} messaging - Clicks on Google's messaging button.
 */

/** @typedef {Omit<MapsDay, "day">} MapsTotals */

/** The numeric fields of a day, in the order of the CSV. */
export const mapsFields = /** @type {const} */ ([
  "views",
  "mapsMobile",
  "mapsDesktop",
  "searchMobile",
  "searchDesktop",
  "calls",
  "directions",
  "website",
  "messaging",
]);

/**
 * @typedef {object} MapsPeriod
 * @property {string} from - First day, included.
 * @property {string} to - Last day, included.
 * @property {MapsTotals} totals - The sums of the period.
 * @property {MapsDay[]} series - One entry per imported day.
 */

/**
 * @typedef {object} BusinessProfileResult
 * @property {string | null} earliest - Oldest imported day, or null before the first import.
 * @property {string | null} latest - Newest imported day.
 * @property {MapsPeriod | null} current - The asked range, cut to the imported days; null when
 * none of its days is imported.
 * @property {MapsPeriod | null} comparison - The period just before, with the same length, only
 * when all of its days are imported (otherwise the change would be wrong).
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
 * The first and the last day of the Business Profile that were imported.
 * @param {Db} db - The database.
 * @returns {Promise<{ earliest: string | null, latest: string | null }>} Both are null before the first import.
 */
export async function businessProfileRange(db) {
  const result = await db.execute(sql`
    select min(day)::text as earliest, max(day)::text as latest from business_profile_daily
  `);
  const row = rowsOf(result)[0];
  return {
    earliest: row?.earliest ? String(row.earliest) : null,
    latest: row?.latest ? String(row.latest) : null,
  };
}

/**
 * The numbers of each imported day of a range, one row per day.
 * @param {Db} db - The database.
 * @param {string} from - First day.
 * @param {string} to - Last day.
 * @param {number} [limit] - The most days to return.
 * @returns {Promise<MapsDay[]>} The days, oldest first.
 */
export async function readMapsDays(db, from, to, limit = MAX_EXPORT_ROWS) {
  const result = await db.execute(sql`
    select
      day::text as day,
      coalesce(sum(value) filter (where metric = 'BUSINESS_IMPRESSIONS_MOBILE_MAPS'), 0)::int as maps_mobile,
      coalesce(sum(value) filter (where metric = 'BUSINESS_IMPRESSIONS_DESKTOP_MAPS'), 0)::int as maps_desktop,
      coalesce(sum(value) filter (where metric = 'BUSINESS_IMPRESSIONS_MOBILE_SEARCH'), 0)::int as search_mobile,
      coalesce(sum(value) filter (where metric = 'BUSINESS_IMPRESSIONS_DESKTOP_SEARCH'), 0)::int as search_desktop,
      coalesce(sum(value) filter (where metric = 'CALL_CLICKS'), 0)::int as calls,
      coalesce(sum(value) filter (where metric = 'BUSINESS_DIRECTION_REQUESTS'), 0)::int as directions,
      coalesce(sum(value) filter (where metric = 'WEBSITE_CLICKS'), 0)::int as website,
      coalesce(sum(value) filter (where metric = 'MESSAGING_CLICKS'), 0)::int as messaging
    from business_profile_daily
    where day between ${from}::date and ${to}::date
    group by day
    order by day
    limit ${limit}
  `);
  return rowsOf(result).map((row) => {
    const mapsMobile = Number(row.maps_mobile ?? 0);
    const mapsDesktop = Number(row.maps_desktop ?? 0);
    const searchMobile = Number(row.search_mobile ?? 0);
    const searchDesktop = Number(row.search_desktop ?? 0);
    return {
      day: String(row.day),
      views: mapsMobile + mapsDesktop + searchMobile + searchDesktop,
      mapsMobile,
      mapsDesktop,
      searchMobile,
      searchDesktop,
      calls: Number(row.calls ?? 0),
      directions: Number(row.directions ?? 0),
      website: Number(row.website ?? 0),
      messaging: Number(row.messaging ?? 0),
    };
  });
}

/**
 * Adds up the days of a period.
 * @param {MapsDay[]} days - The days.
 * @returns {MapsTotals} The sums, zero without days.
 */
export function sumMapsDays(days) {
  const totals = /** @type {MapsTotals} */ (
    Object.fromEntries(mapsFields.map((field) => [field, 0]))
  );
  for (const day of days)
    for (const field of mapsFields) totals[field] += day[field];
  return totals;
}

/**
 * Reads what the Maps section of the Google page shows for a range.
 * @param {Db} db - The database.
 * @param {{ from: string, to: string }} range - The range asked for.
 * @returns {Promise<BusinessProfileResult>} The numbers.
 */
export async function queryBusinessProfile(db, range) {
  const { earliest, latest } = await businessProfileRange(db);
  if (
    earliest === null ||
    latest === null ||
    latest < range.from ||
    earliest > range.to
  ) {
    return { earliest, latest, current: null, comparison: null };
  }
  // Google gives each day about two days late: only the imported days are shown, so a missing
  // day never looks like a day nobody saw the listing.
  const from = range.from < earliest ? earliest : range.from;
  const to = range.to > latest ? latest : range.to;
  const length = daysBetween(from, to);
  const previous = { from: addDays(from, -length), to: addDays(from, -1) };
  const comparable = previous.from >= earliest;

  const [series, previousSeries] = await Promise.all([
    readMapsDays(db, from, to),
    comparable ? readMapsDays(db, previous.from, previous.to) : null,
  ]);
  return {
    earliest,
    latest,
    current: { from, to, totals: sumMapsDays(series), series },
    comparison: previousSeries
      ? {
          ...previous,
          totals: sumMapsDays(previousSeries),
          series: previousSeries,
        }
      : null,
  };
}
