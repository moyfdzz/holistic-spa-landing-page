/**
 * Reads the numbers of the admin panel's pages from the database. The pages call this on the
 * server; the work of turning the answer into tiles and series is in `overview.js`.
 * @module server/admin/dashboard
 */
import {
  countLiveVisitors,
  parseAnalyticsQuery,
  queryAnalyticsCached,
} from "../analytics/query.js";
import { createDb } from "../db/client.js";
import { parseServerEnv } from "../env.js";
import { describeError } from "../errors.js";
import { resolveRange } from "../analytics/range.js";
import { buildOverview, readOverviewRequest } from "./overview.js";
import { buildSite } from "./site.js";
import { buildGoogle, buildMaps, readGoogleRequest } from "./google.js";
import { queryBusinessProfile } from "../google/business-profile-query.js";
import { querySearchConsole } from "../google/query.js";

/**
 * @typedef {object} OverviewLoad
 * @property {boolean} ok - The numbers were read.
 * @property {ReturnType<typeof readOverviewRequest>} request - The range and grouping asked for.
 * @property {number} live - Visitors in the last 30 minutes (0 when not read).
 * @property {import("./overview.js").Overview | null} overview - The tiles and series, or null when not read.
 */

/**
 * Loads what the Resumen page needs.
 * @param {Record<string, unknown>} env - The Worker's environment (it has `DATABASE_URL`).
 * @param {Record<string, string>} query - The query string of the page as an object.
 * @param {Date} now - The current time.
 * @returns {Promise<OverviewLoad>} The data, or `ok: false` with the request when it could not be read.
 */
export async function loadOverview(env, query, now) {
  const request = readOverviewRequest(query, now);
  const parsed = parseAnalyticsQuery(
    {
      from: request.range.from,
      to: request.range.to,
      granularity: request.granularity,
      compare: request.compare ? "previous" : undefined,
    },
    now,
  );
  if (!parsed.ok) return { ok: false, request, live: 0, overview: null };
  try {
    const db = createDb(parseServerEnv(env).DATABASE_URL);
    const [result, live] = await Promise.all([
      queryAnalyticsCached(db, parsed.query, now),
      countLiveVisitors(db, now),
    ]);
    return { ok: true, request, live, overview: buildOverview(result) };
  } catch (error) {
    console.error("overview failed:", describeError(error));
    return { ok: false, request, live: 0, overview: null };
  }
}

/**
 * @typedef {object} SiteLoad
 * @property {boolean} ok - The numbers were read.
 * @property {import("../analytics/range.js").DayRange} range - The range asked for.
 * @property {import("./site.js").SiteOverview | null} site - The blocks of the page, or null when not read.
 */

/**
 * Loads what the Sitio web page needs.
 * @param {Record<string, unknown>} env - The Worker's environment (it has `DATABASE_URL`).
 * @param {Record<string, string>} query - The query string of the page as an object.
 * @param {Date} now - The current time.
 * @returns {Promise<SiteLoad>} The data, or `ok: false` with the range when it could not be read.
 */
export async function loadSite(env, query, now) {
  const range = resolveRange(query, now);
  const parsed = parseAnalyticsQuery(
    { from: range.from, to: range.to, granularity: "day" },
    now,
  );
  if (!parsed.ok) return { ok: false, range, site: null };
  try {
    const db = createDb(parseServerEnv(env).DATABASE_URL);
    const result = await queryAnalyticsCached(db, parsed.query, now);
    return { ok: true, range, site: buildSite(result) };
  } catch (error) {
    console.error("site page failed:", describeError(error));
    return { ok: false, range, site: null };
  }
}

/**
 * @typedef {object} GoogleLoad
 * @property {import("../analytics/range.js").DayRange} range - The range asked for.
 * @property {import("./google.js").GoogleOverview | null} google - The Search Console blocks, or null when not read.
 * @property {import("./google.js").MapsOverview | null} maps - The Google Maps blocks, or null when not read.
 */

/**
 * Loads what the Google page needs. Search Console and Maps are read apart, so a failure in one
 * still shows the other.
 * @param {Record<string, unknown>} env - The Worker's environment (it has `DATABASE_URL`).
 * @param {Record<string, string>} query - The query string of the page as an object.
 * @param {Date} now - The current time.
 * @returns {Promise<GoogleLoad>} The data; a part that could not be read is null.
 */
export async function loadGoogle(env, query, now) {
  const { range, granularity, mapsGranularity } = readGoogleRequest(query, now);
  let db;
  try {
    db = createDb(parseServerEnv(env).DATABASE_URL);
  } catch (error) {
    console.error("google page failed:", describeError(error));
    return { range, google: null, maps: null };
  }
  const [google, maps] = await Promise.all([
    querySearchConsole(db, range).then(
      (result) => buildGoogle(result, granularity),
      (error) => {
        console.error(
          "google page search console failed:",
          describeError(error),
        );
        return null;
      },
    ),
    queryBusinessProfile(db, range).then(
      (result) => buildMaps(result, mapsGranularity),
      (error) => {
        console.error("google page maps failed:", describeError(error));
        return null;
      },
    ),
  ]);
  return { range, google, maps };
}
