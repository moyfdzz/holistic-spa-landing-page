import { describe, expect, it } from "vitest";
import { site } from "../config/site.js";
import { coverageText, joinList, placeName } from "./coverage.js";

describe("joinList", () => {
  it("joins names with commas and the word of the language", () => {
    expect(joinList(["A", "B", "C"], "es")).toBe("A, B y C");
    expect(joinList(["A", "B", "C"], "en")).toBe("A, B and C");
    expect(joinList(["A", "B"], "es")).toBe("A y B");
  });

  it("leaves one name alone and gives nothing for none", () => {
    expect(joinList(["A"], "en")).toBe("A");
    expect(joinList([], "es")).toBe("");
  });
});

describe("coverageText", () => {
  it("names every covered municipality in both languages", () => {
    for (const lang of /** @type {const} */ (["es", "en"])) {
      const text = coverageText(lang);
      for (const name of [
        ...site.coverage.included,
        ...site.coverage.extraCharge,
      ]) {
        expect(text).toContain(name);
      }
      expect(text).not.toMatch(/[{}]/);
    }
  });

  it("says the extra charge in words, with no amount", () => {
    expect(coverageText("es")).toBe(
      "Monterrey, San Pedro Garza García, Guadalupe y Santiago. También vamos a Santa Catarina, Apodaca y San Nicolás de los Garza. En algunas zonas hay un cargo extra que te decimos antes de confirmar.",
    );
    expect(coverageText("en")).toContain("extra charge");
    expect(coverageText("es") + coverageText("en")).not.toMatch(/\d|\$|MXN/);
  });

  it("does not name a municipality that is not covered", () => {
    expect(coverageText("es")).not.toMatch(/Escobedo|Juárez/);
  });
});

describe("placeName", () => {
  it("writes the country in English on English pages only", () => {
    expect(placeName("Nuevo León, México", "en")).toBe("Nuevo León, Mexico");
    expect(placeName("Nuevo León, México", "es")).toBe("Nuevo León, México");
    expect(placeName(site.area, "en")).toMatch(/Mexico$/);
  });
});
