import { describe, expect, it } from "vitest";
import en from "../i18n/en.json";
import es from "../i18n/es.json";
import { site } from "../config/site.js";
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  pageTitle,
} from "../utils/seo.js";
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

  it("keeps the titles and descriptions short enough for search results", () => {
    for (const [id, detail] of Object.entries(serviceDetails)) {
      for (const lang of /** @type {const} */ (["es", "en"])) {
        const { title, description } = detail[lang];
        expect(
          pageTitle(title, site.shortName).length,
          `${id} ${lang}`,
        ).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
        expect(description.length, `${id} ${lang}`).toBeGreaterThan(70);
        expect(description.length, `${id} ${lang}`).toBeLessThanOrEqual(
          MAX_DESCRIPTION_LENGTH,
        );
      }
    }
    for (const texts of [es, en]) {
      expect(texts.meta.homeTitle.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
      expect(
        pageTitle(texts.meta.contactTitle, site.shortName).length,
      ).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
      for (const key of /** @type {const} */ ([
        "homeDescription",
        "contactDescription",
        "privacyDescription",
      ])) {
        expect(texts.meta[key].length, key).toBeLessThanOrEqual(
          MAX_DESCRIPTION_LENGTH,
        );
      }
    }
  });

  it("gives one rule about the doctor on the prenatal page", () => {
    for (const lang of /** @type {const} */ (["es", "en"])) {
      const { paragraphs, care } = serviceDetails.prenatal[lang];
      expect(care, lang).toMatch(/^(Antes de reservar|Before booking)/);
      expect(care, lang).toMatch(/médico|doctor/);
      // It replaces the general text, so it asks what that one asks.
      expect(care, lang).toMatch(/lesión reciente|recent injury/);
      expect(care, lang).toMatch(/condición de salud|health condition/);
      expect(paragraphs.join(" "), lang).not.toMatch(/médico|doctor/);
    }
  });

  it("does not promise the whole metropolitan area or a medical result", () => {
    // The therapist goes to the municipalities of `site.coverage`, and a massage is not a
    // medical treatment (REL-88). The reviews are the clients' own words and are not checked.
    const texts = JSON.stringify([serviceDetails, es, en]);
    const cards = JSON.stringify(services.map((service) => service.text));
    expect(texts + cards).not.toMatch(/área metropolitana|metro area/i);
    expect(texts + cards).not.toMatch(
      /sanación|healing|transformación|transformation|\bcontracturas?\b|muscle knot|retención de líquidos|fluid retention|hip pain|acelera la recuperación|speeds up recovery|rejuvenec|rejuvenate|calidad de vida|quality of life/i,
    );
  });

  it("never mentions a price or a payment", () => {
    const text = JSON.stringify(serviceDetails).toLowerCase();
    for (const word of ["$", "precio", "price", "mxn", "pesos", "paypal"]) {
      expect(text).not.toContain(word);
    }
  });
});
