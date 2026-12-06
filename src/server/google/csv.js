/**
 * CSV export of the Google page. Pure functions.
 * @module server/google/csv
 */
import { csvCell } from "../analytics/csv.js";
import { mapsFields } from "./business-profile-query.js";

/** Marks the file as UTF-8 so Excel shows accents correctly. */
const BOM = "\uFEFF";

/** First column of each table. */
const firstColumn = /** @type {const} */ ({
  series: "day",
  queries: "query",
  pages: "page",
});

/**
 * Builds the CSV of a table. The searches are typed by people, so a cell that a spreadsheet
 * would read as a formula is neutralized (see `csvCell`).
 * @param {keyof typeof firstColumn} table - `series`, `queries` or `pages`.
 * @param {Array<import("./query.js").Metrics & { key: string }>} rows - The rows.
 * @returns {string} The CSV, with a byte order mark, a header and `\r\n` line ends.
 */
export function toSearchConsoleCsv(table, rows) {
  const header = [
    firstColumn[table],
    "clicks",
    "impressions",
    "ctr",
    "position",
  ];
  const round = (/** @type {number} */ value, /** @type {number} */ digits) =>
    Number(value.toFixed(digits));
  const lines = rows.map((row) =>
    [
      csvCell(row.key),
      csvCell(row.clicks),
      csvCell(row.impressions),
      csvCell(round(row.ctr, 4)),
      csvCell(row.position === null ? null : round(row.position, 2)),
    ].join(","),
  );
  return `${BOM}${[header.join(","), ...lines].join("\r\n")}\r\n`;
}

/** Columns of the Maps table, in the order of `mapsFields`. */
const mapsHeader = [
  "day",
  "views",
  "maps_mobile",
  "maps_desktop",
  "search_mobile",
  "search_desktop",
  "calls",
  "directions",
  "website",
  "messaging",
];

/**
 * Builds the CSV of the Maps numbers, one line per day.
 * @param {import("./business-profile-query.js").MapsDay[]} days - The days.
 * @returns {string} The CSV, with a byte order mark, a header and `\r\n` line ends.
 */
export function toMapsCsv(days) {
  const lines = days.map((day) =>
    [day.day, ...mapsFields.map((field) => day[field])]
      .map((value) => csvCell(value))
      .join(","),
  );
  return `${BOM}${[mapsHeader.join(","), ...lines].join("\r\n")}\r\n`;
}

/**
 * Name of the downloaded file.
 * @param {string} table - The table.
 * @param {{ from: string, to: string }} range - The range.
 * @returns {string} For example `google-queries-2026-11-01_2026-11-30.csv`.
 */
export function searchConsoleCsvFilename(table, range) {
  return `google-${table}-${range.from}_${range.to}.csv`;
}
