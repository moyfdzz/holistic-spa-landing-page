/**
 * POST /api/collect: receives the events of the anonymous, cookieless tracker. The answer is
 * decided in `server/analytics/receive.js`.
 */
import { env } from "cloudflare:workers";
import { site } from "../../config/site.js";
import { receiveEvent } from "../../server/analytics/receive.js";
import { createDb } from "../../server/db/client.js";
import { parseServerEnv } from "../../server/env.js";

export const prerender = false;

/**
 * @param {{ request: Request }} context - The Astro context.
 * @returns {Promise<Response>} 204, 400, 413 or 500.
 */
export async function POST({ request }) {
  // The database is only opened for events that will be stored.
  /** @type {ReturnType<typeof createDb> | undefined} */
  let db;
  return receiveEvent(request, {
    getDb: () => (db ??= createDb(parseServerEnv(env).DATABASE_URL)),
    siteHost: new URL(site.url).hostname,
    now: new Date(),
  });
}
