import { describe, expect, it } from "vitest";
import en from "../i18n/en.json";
import es from "../i18n/es.json";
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

  it("never asks for health details when booking, which could mean the form", () => {
    const texts = JSON.stringify([
      serviceDetails,
      es.servicePage,
      en.servicePage,
    ]);
    expect(texts).not.toMatch(/al reservar|when you book|when booking/i);
    // Every sentence that asks the client to tell something says where.
    const asks = texts
      .split(/(?<=[.!?])\s+|","/)
      .filter((sentence) => /cuéntanos|avísanos|tell us/i.test(sentence));
    expect(asks.length).toBeGreaterThan(0);
    for (const sentence of asks) {
      expect(sentence, sentence).toMatch(/WhatsApp/);
    }
    for (const care of [es.servicePage.careText, en.servicePage.careText]) {
      expect(care).toContain("WhatsApp");
      expect(care).toMatch(/en persona|in person/);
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
