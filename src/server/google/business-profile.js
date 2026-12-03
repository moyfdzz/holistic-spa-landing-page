/**
 * Reads the daily numbers of the Google Business Profile (the Maps listing) from the Business
 * Profile Performance API. One request gives every metric for a whole range of days.
 * @module server/google/business-profile
 */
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
                        // A plain number is taken too, so one odd point cannot stop the run.
                        value: z
                          .union([
                            z.string().regex(/^\d{1,20}$/),
                            z.number().int().nonnegative(),
                          ])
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

/** A refusal of the API, with its HTTP status so the caller can react to it. */
export class BusinessProfileApiError extends SafeError {
  /**
   * @param {string} message - A message with nothing sensitive in it.
   * @param {number} status - The HTTP status of the answer.
   */
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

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
 * Turns an answer into one row per day and metric. On a kept day, a metric without a value is
 * zero, as Google documents. Google may also list the newest days before it has processed them,
 * with no value at all, so the days at the end of the range where no metric has a value are
 * left out instead of being stored as days of zeros; the next nights ask for them again.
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
        const values = byDay.get(day) ?? new Map();
        byDay.set(day, values);
        if (point.value === undefined) continue;
        const value = Number(point.value);
        if (value > INTEGER_MAX)
          throw new SafeError("Business Profile answered a number too large");
        values.set(series.dailyMetric, value);
      }
    }
  }
  const days = [...byDay.keys()].sort();
  while (days.length > 0 && byDay.get(days[days.length - 1])?.size === 0)
    days.pop();
  return days.flatMap((day) =>
    DAILY_METRICS.map((metric) => ({
      day,
      metric,
      value: byDay.get(day)?.get(metric) ?? 0,
    })),
  );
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
      400: ": the range of days was refused",
      403: ": check that the Business Profile Performance API is enabled and that the account of the refresh token manages the listing",
      404: ": check BUSINESS_PROFILE_LOCATION_ID",
    };
    throw new BusinessProfileApiError(
      `Business Profile API answered ${response.status} (${word})${hints[response.status] ?? ""}`,
      response.status,
    );
  }
}
