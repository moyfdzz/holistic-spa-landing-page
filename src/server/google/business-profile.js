/**
 * Reads the daily numbers of the Google Business Profile (the Maps listing) from the Business
 * Profile Performance API. One request gives every metric for a whole range of days.
 * @module server/google/business-profile
 */
import { addDays } from "../analytics/visitor.js";
import { SafeError, safeWord } from "../errors.js";
import { MAX_ATTEMPTS, waitAfter } from "./search-console.js";
import { z } from "zod";

/** Where the Performance API lives (documented by Google). */
export const PERFORMANCE_API =
  "https://businessprofileperformance.googleapis.com/v1";

/**
 * The metrics that are imported, with Google's names. Left out: bookings and food orders (they
 * do not apply to the business) and conversations (deprecated by Google).
 */
export const DAILY_METRICS = /** @type {const} */ ([
  "BUSINESS_IMPRESSIONS_MOBILE_MAPS",
  "BUSINESS_IMPRESSIONS_DESKTOP_MAPS",
  "BUSINESS_IMPRESSIONS_MOBILE_SEARCH",
  "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH",
  "CALL_CLICKS",
  "WEBSITE_CLICKS",
  "BUSINESS_DIRECTION_REQUESTS",
  "MESSAGING_CLICKS",
]);

/** Largest number a column `integer` of Postgres holds. */
const INTEGER_MAX = 2147483647;

const answerSchema = z.object({
  multiDailyMetricTimeSeries: z
    .array(
      z.object({
        dailyMetricTimeSeries: z
          .array(
            z.object({
              dailyMetric: z.string(),
              timeSeries: z
                .object({
                  datedValues: z
                    .array(
                      z.object({
                        date: z.object({
                          year: z.number().int(),
                          month: z.number().int(),
                          day: z.number().int(),
                        }),
                        // An int64 written as text; Google leaves it out when it is zero.
                        value: z
                          .string()
                          .regex(/^\d{1,10}$/)
                          .optional(),
                      }),
                    )
                    .optional(),
                })
                .optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

/**
 * @typedef {object} BusinessProfileClient
 * @property {typeof fetch} fetchFn - `fetch`, or a fake in tests.
 * @property {string} token - The access token.
 * @property {string} locationId - The digits of `locations/{id}`.
 * @property {(milliseconds: number) => Promise<void>} sleep - Waits; a fake in tests.
 */

/**
 * @typedef {object} MetricRow
 * @property {string} day - The day as `YYYY-MM-DD`.
 * @property {string} metric - One of `DAILY_METRICS`.
 * @property {number} value - The count of that day.
 */

/**
 * Builds the address of the request, as the example of Google's reference writes it.
 * @param {string} locationId - The listing id.
 * @param {string} from - The first day, `YYYY-MM-DD`.
 * @param {string} to - The last day, `YYYY-MM-DD`.
 * @returns {string} The address.
 */
export function metricsUrl(locationId, from, to) {
  const params = new URLSearchParams();
  for (const metric of DAILY_METRICS) params.append("dailyMetrics", metric);
  for (const [name, day] of [
    ["start_date", from],
    ["end_date", to],
  ]) {
    const [year, month, date] = day.split("-").map(Number);
    params.set(`dailyRange.${name}.year`, String(year));
    params.set(`dailyRange.${name}.month`, String(month));
    params.set(`dailyRange.${name}.day`, String(date));
  }
  return `${PERFORMANCE_API}/locations/${encodeURIComponent(locationId)}:fetchMultiDailyMetricsTimeSeries?${params}`;
}

/**
 * Writes a date of the API as a day key.
 * @param {{ year: number, month: number, day: number }} date - The date of a data point.
 * @returns {string} The day as `YYYY-MM-DD`.
 */
function toDay({ year, month, day }) {
  const pad = (/** @type {number} */ value) => String(value).padStart(2, "0");
  return `${year}-${pad(month)}-${pad(day)}`;
}

/**
 * Turns an answer into one row per day and metric. Only the days the answer names are kept
 * (a day Google has not processed yet is not stored as a day of zeros); on those days, a metric
 * without a value is zero, as Google documents.
 * @param {z.infer<typeof answerSchema>} answer - The parsed answer.
 * @param {string} from - The first day asked for.
 * @param {string} to - The last day asked for.
 * @returns {MetricRow[]} The rows, oldest day first, in the order of `DAILY_METRICS`.
 */
export function toMetricRows(answer, from, to) {
  /** @type {Set<string>} */
  const wanted = new Set(DAILY_METRICS);
  /** @type {Map<string, Map<string, number>>} */
  const byDay = new Map();
  for (const group of answer.multiDailyMetricTimeSeries ?? []) {
    for (const series of group.dailyMetricTimeSeries ?? []) {
      if (!wanted.has(series.dailyMetric)) continue;
      for (const point of series.timeSeries?.datedValues ?? []) {
        const day = toDay(point.date);
        if (day < from || day > to) continue;
        const value = Number(point.value ?? "0");
        if (value > INTEGER_MAX)
          throw new SafeError("Business Profile answered a number too large");
        const values = byDay.get(day) ?? new Map();
        values.set(series.dailyMetric, value);
        byDay.set(day, values);
      }
    }
  }
  /** @type {MetricRow[]} */
  const rows = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const values = byDay.get(day);
    if (!values) continue;
    for (const metric of DAILY_METRICS)
      rows.push({ day, metric, value: values.get(metric) ?? 0 });
  }
  return rows;
}

/**
 * Reads every imported metric for a range of days, trying again when the failure can pass (too
 * many requests or a server problem).
 * @param {BusinessProfileClient} client - The connection.
 * @param {string} from - The first day, `YYYY-MM-DD`.
 * @param {string} to - The last day, `YYYY-MM-DD`.
 * @returns {Promise<MetricRow[]>} One row per day and metric for the days Google answered.
 * @throws {Error} With the status and Google's status word, never the token or the body.
 */
export async function fetchDailyMetrics(client, from, to) {
  const url = metricsUrl(client.locationId, from, to);
  // Called on its own: `client.fetchFn(...)` would run the `fetch` of Workers with `client` as
  // `this`, and Workers answers that with "TypeError: Illegal invocation".
  const { fetchFn } = client;
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetchFn(url, {
      headers: { Authorization: `Bearer ${client.token}` },
    });
    if (response.ok) {
      const parsed = answerSchema.safeParse(
        await response.json().catch(() => null),
      );
      if (!parsed.success)
        throw new SafeError(
          "Business Profile answered with an unexpected shape",
        );
      return toMetricRows(parsed.data, from, to);
    }
    const retry = response.status === 429 || response.status >= 500;
    if (retry && attempt < MAX_ATTEMPTS) {
      await client.sleep(waitAfter(response, attempt));
      continue;
    }
    /** @type {{ error?: { status?: unknown } }} */
    const data = await response.json().catch(() => ({}));
    const word = safeWord(data.error?.status);
    /** @type {Record<number, string>} */
    const hints = {
      400: ": check the range of days, Google keeps a limited history (HISTORY_DAYS)",
      403: ": check that the Business Profile Performance API is enabled and that the account of the refresh token manages the listing",
      404: ": check BUSINESS_PROFILE_LOCATION_ID",
    };
    throw new SafeError(
      `Business Profile API answered ${response.status} (${word})${hints[response.status] ?? ""}`,
    );
  }
}
