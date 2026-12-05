/**
 * The daily import of the Business Profile: which days to ask for, and the run that asks and
 * stores. One request covers the whole range, so the history comes in on the first night.
 * @module server/google/business-profile-import
 */
import { addDays, dayKey } from "../analytics/visitor.js";
import { refreshAccessToken } from "./auth.js";
import {
  BusinessProfileApiError,
  fetchDailyMetrics,
} from "./business-profile.js";
import {
  latestBusinessProfileDay,
  upsertBusinessProfileRows,
} from "./store.js";

/**
 * Days of history asked for on the first run, about 18 months. Google's reference does not
 * say how far back the data goes; this stays under the 18 months that are commonly reported.
 */
export const HISTORY_DAYS = 540;

/**
 * Shorter histories tried on the first run, one after the other, when Google refuses the range
 * with a 400; otherwise a refused range would be asked for again, and refused, every night.
 */
export const SHORTER_HISTORIES = [365, 180, 90];

/**
 * Days asked for again on every run, the newest ones, because Google fills a day in late. They
 * also cover the nights a run was missed, up to this many.
 */
export const RECENT_DAYS = 14;

/**
 * Works out the range of days to ask for.
 * @param {object} input - The facts.
 * @param {string} input.yesterday - The last day that can have data.
 * @param {string | null} input.latest - The newest day already imported.
 * @returns {{ from: string, to: string }} The range, both days included.
 */
export function planBusinessProfileRange({ yesterday, latest }) {
  if (latest === null)
    return { from: addDays(yesterday, -(HISTORY_DAYS - 1)), to: yesterday };
  // After missed nights, start at the last imported day so the gap is filled too.
  const recentStart = addDays(yesterday, -(RECENT_DAYS - 1));
  return {
    from: latest < recentStart ? latest : recentStart,
    to: yesterday,
  };
}

/**
 * @typedef {object} BusinessProfileSummary
 * @property {boolean} skipped - Nothing was done.
 * @property {string} [reason] - Why, when it was skipped.
 * @property {number} days - How many days Google answered.
 * @property {number} rows - How many rows were written.
 * @property {string | null} from - The first day asked for.
 * @property {string | null} to - The last day asked for.
 */

/**
 * Imports the Business Profile. It logs nothing itself: the caller logs the summary, which has
 * counts only.
 * @param {object} input - What the import needs.
 * @param {import("./store.js").Db} input.db - The database.
 * @param {import("./config.js").BusinessProfileConfig} input.config - The settings.
 * @param {Date} input.now - The current time.
 * @param {typeof fetch} [input.fetchFn] - `fetch`, or a fake in tests.
 * @param {(milliseconds: number) => Promise<void>} [input.sleep] - Waits; a fake in tests.
 * @param {typeof refreshAccessToken} [input.tokenFn] - Gets the access token; a fake in tests.
 * @returns {Promise<BusinessProfileSummary>} What was done.
 */
export async function runBusinessProfileImport({
  db,
  config,
  now,
  fetchFn = fetch,
  sleep = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
  tokenFn = refreshAccessToken,
}) {
  if (!config.configured)
    return {
      skipped: true,
      reason: `not configured (missing ${config.missing.join(", ")})`,
      days: 0,
      rows: 0,
      from: null,
      to: null,
    };
  const latest = await latestBusinessProfileDay(db);
  const yesterday = addDays(dayKey(now), -1);
  const planned = planBusinessProfileRange({ yesterday, latest });
  const fallbacks =
    latest === null
      ? SHORTER_HISTORIES.map((days) => addDays(yesterday, -(days - 1)))
      : [];
  // Wrapped so that `client.fetchFn(...)` cannot hand the client to the `fetch` of Workers as
  // `this`, which Workers refuses with "TypeError: Illegal invocation".
  /** @type {typeof fetch} */
  const plainFetch = (input, init) => fetchFn(input, init);
  const token = await tokenFn(config.oauth, plainFetch);
  const client = {
    fetchFn: plainFetch,
    token,
    locationId: config.locationId,
    sleep,
  };
  let from = planned.from;
  const { to } = planned;
  /** @type {import("./business-profile.js").MetricRow[]} */
  let rows;
  for (;;) {
    try {
      rows = await fetchDailyMetrics(client, from, to);
      break;
    } catch (error) {
      const next = fallbacks.shift();
      const refused =
        error instanceof BusinessProfileApiError && error.status === 400;
      if (!refused || next === undefined) throw error;
      from = next;
    }
  }
  const written = await upsertBusinessProfileRows(db, rows);
  return {
    skipped: false,
    days: new Set(rows.map((row) => row.day)).size,
    rows: written,
    from,
    to,
  };
}
