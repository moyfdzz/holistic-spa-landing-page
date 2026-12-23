/**
 * The whole answer of `POST /api/collect`, apart from where the database comes from, so it can
 * be tested without the Worker.
 * @module server/analytics/receive
 */
import { describeError } from "../errors.js";
import { buildEventRow } from "./collect.js";
import { getDailySalt, insertEvent } from "./store.js";
import { dayKey } from "./visitor.js";

/** Largest body accepted, in bytes. An event is far smaller. */
export const MAX_BODY_BYTES = 2048;

/**
 * Receives one event of the tracker. It answers 204 for everything it accepts or deliberately
 * ignores (bots, Do Not Track, other origins), so the tracker never learns why, and 400 for a
 * malformed or out-of-range request, which stores nothing.
 * @param {Request} request - The request.
 * @param {object} options - What the route provides.
 * @param {() => import("./store.js").Db} options.getDb - Opens the database. Called only for events that will be stored.
 * @param {string} options.siteHost - Host of the production site.
 * @param {Date} options.now - The current time.
 * @returns {Promise<Response>} 204, 400, 413 or 500.
 */
export async function receiveEvent(request, { getDb, siteHost, now }) {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  const text = await request.text();
  // Bytes, not characters: a character can take up to three.
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES)
    return new Response(null, { status: 413 });

  /** @type {unknown} */
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }

  try {
    const result = await buildEventRow({
      body,
      headers: request.headers,
      cf: /** @type {Request & { cf?: { country?: string, region?: string, city?: string } }} */ (
        request
      ).cf,
      siteHost,
      getSalt: () => getDailySalt(getDb(), dayKey(now)),
      now,
    });
    if ("dropped" in result) {
      return new Response(null, {
        status: result.dropped === "invalid" ? 400 : 204,
      });
    }
    await insertEvent(getDb(), result.row);
    return new Response(null, { status: 204 });
  } catch (error) {
    // The class and the code only, never the event: see `describeError`.
    console.error("collect failed:", describeError(error));
    return new Response(null, { status: 500 });
  }
}
