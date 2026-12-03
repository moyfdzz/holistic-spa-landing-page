// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  BusinessProfileApiError,
  DAILY_METRICS,
  fetchDailyMetrics,
  metricsUrl,
  PERFORMANCE_API,
} from "./business-profile.js";
import { MAX_ATTEMPTS } from "./search-console.js";

/**
 * Builds a client with a scripted `fetch`.
 * @param {Array<Response | (() => Response)>} answers - What `fetch` answers, in order.
 * @returns {{ client: import("./business-profile.js").BusinessProfileClient, fetchFn: ReturnType<typeof vi.fn>, sleeps: number[] }} The client and what it did.
 */
function scripted(answers) {
  const queue = [...answers];
  // Like the `fetch` of Workers, it refuses to be called as a method of another object.
  const fetchFn = vi.fn(
    /**
     * @this {unknown}
     * @returns {Promise<Response>} The next scripted answer.
     */
    async function () {
      if (this !== undefined && this !== globalThis)
        throw new TypeError("Illegal invocation");
      const next = queue.shift();
      if (!next) throw new Error("the test did not script this request");
      return typeof next === "function" ? next() : next;
    },
  );
  /** @type {number[]} */
  const sleeps = [];
  return {
    fetchFn,
    sleeps,
    client: {
      fetchFn: /** @type {typeof fetch} */ (/** @type {unknown} */ (fetchFn)),
      token: "token-de-prueba",
      locationId: "1234567890",
      sleep: async (milliseconds) => {
        sleeps.push(milliseconds);
      },
    },
  };
}

/**
 * A data point as the API writes it: the value is text, and it is missing when it is zero.
 * @param {string} day - The day as `YYYY-MM-DD`.
 * @param {number} value - The count.
 * @returns {{ date: { year: number, month: number, day: number }, value?: string }} The point.
 */
const point = (day, value) => {
  const [year, month, date] = day.split("-").map(Number);
  return {
    date: { year, month, day: date },
    ...(value === 0 ? {} : { value: String(value) }),
  };
};

/**
 * A recorded answer of fetchMultiDailyMetricsTimeSeries, written by hand from Google's reference.
 * @param {Record<string, Array<ReturnType<typeof point>>>} series - The points of each metric.
 * @returns {Response} The answer.
 */
const answer = (series) =>
  Response.json({
    multiDailyMetricTimeSeries: [
      {
        dailyMetricTimeSeries: Object.entries(series).map(
          ([dailyMetric, datedValues]) => ({
            dailyMetric,
            timeSeries: { datedValues },
          }),
        ),
      },
    ],
  });

describe("metricsUrl", () => {
  it("asks for every metric and the range, as Google's example writes it", () => {
    const url = new URL(metricsUrl("1234567890", "2025-06-01", "2026-12-02"));
    expect(`${url.origin}${url.pathname}`).toBe(
      `${PERFORMANCE_API}/locations/1234567890:fetchMultiDailyMetricsTimeSeries`,
    );
    expect(url.searchParams.getAll("dailyMetrics")).toEqual([...DAILY_METRICS]);
    expect(Object.fromEntries([...url.searchParams].slice(-6))).toEqual({
      "dailyRange.start_date.year": "2025",
      "dailyRange.start_date.month": "6",
      "dailyRange.start_date.day": "1",
      "dailyRange.end_date.year": "2026",
      "dailyRange.end_date.month": "12",
      "dailyRange.end_date.day": "2",
    });
  });
});

describe("fetchDailyMetrics", () => {
  it("sends a GET with the token and gives one row per day and metric", async () => {
    const { client, fetchFn } = scripted([
      answer({
        CALL_CLICKS: [point("2026-12-01", 2), point("2026-12-02", 0)],
        WEBSITE_CLICKS: [point("2026-12-01", 0), point("2026-12-02", 5)],
      }),
    ]);
    const rows = await fetchDailyMetrics(client, "2026-12-01", "2026-12-02");
    const [url, init] = /** @type {[string, RequestInit]} */ (
      fetchFn.mock.calls[0]
    );
    expect(url).toBe(metricsUrl("1234567890", "2026-12-01", "2026-12-02"));
    expect(init.method).toBeUndefined();
    expect(init.headers).toEqual({ Authorization: "Bearer token-de-prueba" });
    // Every metric on each day Google named, zero when it has no value.
    expect(rows).toHaveLength(2 * DAILY_METRICS.length);
    expect(rows).toContainEqual({
      day: "2026-12-01",
      metric: "CALL_CLICKS",
      value: 2,
    });
    expect(rows).toContainEqual({
      day: "2026-12-02",
      metric: "WEBSITE_CLICKS",
      value: 5,
    });
    expect(rows).toContainEqual({
      day: "2026-12-02",
      metric: "CALL_CLICKS",
      value: 0,
    });
    expect(rows).toContainEqual({
      day: "2026-12-01",
      metric: "BUSINESS_DIRECTION_REQUESTS",
      value: 0,
    });
    expect(rows[0].day).toBe("2026-12-01");
  });

  it("leaves out days Google did not name, metrics it was not asked for and days outside the range", async () => {
    const { client } = scripted([
      answer({
        CALL_CLICKS: [point("2026-11-30", 9), point("2026-12-01", 1)],
        BUSINESS_FOOD_ORDERS: [point("2026-12-01", 7)],
      }),
    ]);
    const rows = await fetchDailyMetrics(client, "2026-12-01", "2026-12-03");
    expect(new Set(rows.map((row) => row.day))).toEqual(
      new Set(["2026-12-01"]),
    );
    expect(rows.map((row) => row.metric)).not.toContain("BUSINESS_FOOD_ORDERS");
  });

  it("gives no rows when Google has nothing", async () => {
    const { client } = scripted([Response.json({})]);
    expect(await fetchDailyMetrics(client, "2026-12-01", "2026-12-02")).toEqual(
      [],
    );
  });

  it("tries again after 429 and 5xx, waiting as Google asks", async () => {
    const { client, fetchFn, sleeps } = scripted([
      new Response(null, { status: 429, headers: { "Retry-After": "3" } }),
      new Response(null, { status: 503 }),
      answer({ CALL_CLICKS: [point("2026-12-01", 1)] }),
    ]);
    const rows = await fetchDailyMetrics(client, "2026-12-01", "2026-12-01");
    expect(rows).toHaveLength(DAILY_METRICS.length);
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(sleeps).toEqual([3000, 1000]);
  });

  it("gives up after the last try", async () => {
    const { client, fetchFn } = scripted(
      Array.from(
        { length: MAX_ATTEMPTS },
        () => () => new Response(null, { status: 500 }),
      ),
    );
    await expect(
      fetchDailyMetrics(client, "2026-12-01", "2026-12-01"),
    ).rejects.toThrow("Business Profile API answered 500 (unknown)");
    expect(fetchFn).toHaveBeenCalledTimes(MAX_ATTEMPTS);
  });

  it("explains a refusal with a hint and never the token or the body", async () => {
    const { client } = scripted([
      Response.json(
        {
          error: {
            status: "PERMISSION_DENIED",
            message: "detalle secreto del cuerpo",
          },
        },
        { status: 403 },
      ),
    ]);
    const error = await fetchDailyMetrics(
      client,
      "2026-12-01",
      "2026-12-01",
    ).catch((/** @type {unknown} */ caught) => caught);
    expect(String(error)).toContain(
      "Business Profile API answered 403 (PERMISSION_DENIED): check that the Business Profile Performance API is enabled",
    );
    expect(String(error)).not.toContain("detalle secreto");
    expect(String(error)).not.toContain("token-de-prueba");
  });

  it("refuses an answer of an unexpected shape", async () => {
    const { client } = scripted([
      Response.json({
        multiDailyMetricTimeSeries: [
          {
            dailyMetricTimeSeries: [
              {
                dailyMetric: "CALL_CLICKS",
                timeSeries: { datedValues: [{ value: "1" }] },
              },
            ],
          },
        ],
      }),
    ]);
    await expect(
      fetchDailyMetrics(client, "2026-12-01", "2026-12-01"),
    ).rejects.toThrow("unexpected shape");
  });

  it("refuses a number too large for the table", async () => {
    const { client } = scripted([
      answer({ CALL_CLICKS: [point("2026-12-01", 9999999999)] }),
    ]);
    await expect(
      fetchDailyMetrics(client, "2026-12-01", "2026-12-01"),
    ).rejects.toThrow("too large");
  });

  it("leaves out the newest days Google listed with no value at all, and keeps quiet days before them", async () => {
    const { client } = scripted([
      answer({
        CALL_CLICKS: [
          point("2026-11-29", 3),
          point("2026-11-30", 0),
          point("2026-12-01", 0),
          point("2026-12-02", 0),
        ],
        WEBSITE_CLICKS: [
          point("2026-11-29", 0),
          point("2026-11-30", 0),
          point("2026-12-01", 2),
          point("2026-12-02", 0),
        ],
      }),
    ]);
    const rows = await fetchDailyMetrics(client, "2026-11-29", "2026-12-02");
    expect([...new Set(rows.map((row) => row.day))]).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
    ]);
    expect(rows).toContainEqual({
      day: "2026-11-30",
      metric: "CALL_CLICKS",
      value: 0,
    });
  });

  it("takes a value written as a number", async () => {
    const { client } = scripted([
      Response.json({
        multiDailyMetricTimeSeries: [
          {
            dailyMetricTimeSeries: [
              {
                dailyMetric: "CALL_CLICKS",
                timeSeries: {
                  datedValues: [
                    { date: { year: 2026, month: 12, day: 1 }, value: 4 },
                  ],
                },
              },
            ],
          },
        ],
      }),
    ]);
    const rows = await fetchDailyMetrics(client, "2026-12-01", "2026-12-01");
    expect(rows).toContainEqual({
      day: "2026-12-01",
      metric: "CALL_CLICKS",
      value: 4,
    });
  });

  it("gives the status of a refusal to the caller", async () => {
    const { client } = scripted([
      Response.json({ error: { status: "INVALID_ARGUMENT" } }, { status: 400 }),
    ]);
    const error = await fetchDailyMetrics(
      client,
      "2025-01-01",
      "2026-12-01",
    ).catch((/** @type {unknown} */ caught) => caught);
    expect(error).toBeInstanceOf(BusinessProfileApiError);
    expect(/** @type {BusinessProfileApiError} */ (error).status).toBe(400);
  });
});
