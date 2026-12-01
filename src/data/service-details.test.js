import { describe, expect, it } from "vitest";
import { serviceDetails } from "./service-details.js";
import { services } from "./services.js";

describe("service details", () => {
  it("has the texts of every service in both languages", () => {
    expect(Object.keys(serviceDetails).sort()).toEqual(
      services.map((service) => service.id).sort(),
    );
    for (const [id, detail] of Object.entries(serviceDetails)) {
      for (const lang of /** @type {const} */ (["es", "en"])) {
        const text = detail[lang];
        expect(text.title, `${id} ${lang}`).toContain("Monterrey");
        expect(text.paragraphs.length, `${id} ${lang}`).toBeGreaterThan(0);
        expect(text.idealFor.length, `${id} ${lang}`).toBeGreaterThan(0);
        expect(text.paragraphs.length).toBe(detail.es.paragraphs.length);
        expect(text.idealFor.length).toBe(detail.es.idealFor.length);
      }
    }
  });

  it("keeps the descriptions short enough for search results", () => {
    for (const [id, detail] of Object.entries(serviceDetails)) {
      for (const lang of /** @type {const} */ (["es", "en"])) {
        const { description } = detail[lang];
        expect(description.length, `${id} ${lang}`).toBeGreaterThan(70);
        expect(description.length, `${id} ${lang}`).toBeLessThanOrEqual(170);
      }
    }
  });

  it("never mentions a price or a payment", () => {
    const text = JSON.stringify(serviceDetails).toLowerCase();
    for (const word of ["$", "precio", "price", "mxn", "pesos", "paypal"]) {
      expect(text).not.toContain(word);
    }
  });
});
