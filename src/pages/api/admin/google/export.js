/**
 * GET /api/admin/google/export?table=series|queries|pages|maps&from&to
 * Downloads one table of the Google page as CSV, whole: the Search Console tables, or `maps`,
 * the Google Maps listing numbers of each day. The middleware has already checked that the
 * request is from the owner.
 */
import { env } from "cloudflare:workers";
import { z } from "zod";
import { refuseUnguarded } from "../../../../server/admin/guard.js";
import { createDb } from "../../../../server/db/client.js";
import { parseServerEnv } from "../../../../server/env.js";
import { describeError } from "../../../../server/errors.js";
import {
  BUSINESS_PROFILE_START_DAY,
  readMapsDays,
} from "../../../../server/google/business-profile-query.js";
import {
  searchConsoleCsvFilename,
  toMapsCsv,
  toSearchConsoleCsv,
} from "../../../../server/google/csv.js";
import {
  parseSearchConsoleRange,
  readSearchConsoleTable,
  searchConsoleTables,
} from "../../../../server/google/query.js";

export const prerender = false;

const tableSchema = z.enum([...searchConsoleTables, "maps"]);

/**
 * @param {string} error - What was wrong, without details.
 * @param {number} status - HTTP status.
 * @returns {Response} A JSON error.
 */
function fail(error, status) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * @param {{ url: URL, locals: App.Locals }} context - The Astro context.
 * @returns {Promise<Response>} The CSV, 400 for a wrong query or 500 when the database fails.
 */
export async function GET({ url, locals }) {
  const refusal = refuseUnguarded(locals);
  if (refusal) return refusal;
  const params = Object.fromEntries(url.searchParams);
  const table = tableSchema.safeParse(params.table);
  if (!table.success) return fail("Invalid table", 400);
  const maps = table.data === "maps";
  const parsed = parseSearchConsoleRange(
    params,
    new Date(),
    maps ? BUSINESS_PROFILE_START_DAY : undefined,
  );
  if (!parsed.ok) return fail(parsed.error, 400);
  try {
    const db = createDb(parseServerEnv(env).DATABASE_URL);
    const csv =
      table.data === "maps"
        ? toMapsCsv(await readMapsDays(db, parsed.range.from, parsed.range.to))
        : toSearchConsoleCsv(
            table.data,
            await readSearchConsoleTable(db, parsed.range, table.data),
          );
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${searchConsoleCsvFilename(table.data, parsed.range)}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("google export failed:", describeError(error));
    return fail("Could not read the numbers", 500);
  }
}
