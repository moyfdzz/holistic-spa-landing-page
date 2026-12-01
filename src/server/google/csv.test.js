import { describe, expect, it } from "vitest";
import { searchConsoleCsvFilename, toSearchConsoleCsv } from "./csv.js";

describe("toSearchConsoleCsv", () => {
  it("writes a header and one line per row, with rounded ratios", () => {
    const csv = toSearchConsoleCsv("queries", [
      {
        key: "masajes, a domicilio",
        clicks: 1,
        impressions: 3,
        ctr: 1 / 3,
        position: 6.666,
      },
    ]);
    expect(csv).toBe(
      '﻿query,clicks,impressions,ctr,position\r\n"masajes, a domicilio",1,3,0.3333,6.67\r\n',
    );
  });

  it("neutralizes a search that a spreadsheet would read as a formula", () => {
    const csv = toSearchConsoleCsv("queries", [
      { key: "=HYPERLINK()", clicks: 0, impressions: 1, ctr: 0, position: 2 },
    ]);
    expect(csv).toContain("\r\n'=HYPERLINK(),0,1,0,2\r\n");
  });

  it("leaves the position empty when there were no impressions", () => {
    const csv = toSearchConsoleCsv("series", [
      { key: "2026-11-21", clicks: 0, impressions: 0, ctr: 0, position: null },
    ]);
    expect(csv.split("\r\n")[0]).toBe("﻿day,clicks,impressions,ctr,position");
    expect(csv).toContain("\r\n2026-11-21,0,0,0,\r\n");
  });
});

describe("searchConsoleCsvFilename", () => {
  it("names the file after the table and the range", () => {
    expect(
      searchConsoleCsvFilename("pages", {
        from: "2026-11-01",
        to: "2026-11-30",
      }),
    ).toBe("google-pages-2026-11-01_2026-11-30.csv");
  });
});
