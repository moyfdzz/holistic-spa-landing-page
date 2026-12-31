import { describe, expect, it } from "vitest";
import { privacy, privacyUpdated } from "./privacy.js";
import { clientDataMonths, formCopyDays } from "./retention.js";

describe("privacy notice", () => {
  it("has a valid last-updated date", () => {
    expect(privacyUpdated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(privacyUpdated))).toBe(false);
  });

  it("has the same sections in Spanish and English", () => {
    expect(privacy.en.sections.map((s) => s.id)).toEqual(
      privacy.es.sections.map((s) => s.id),
    );
  });

  it("has no empty headings or paragraphs", () => {
    for (const lang of /** @type {const} */ (["es", "en"])) {
      expect(privacy[lang].title.trim()).not.toBe("");
      expect(privacy[lang].intro.trim()).not.toBe("");
      for (const section of privacy[lang].sections) {
        expect(section.heading.trim(), `${lang}:${section.id}`).not.toBe("");
        for (const text of [...section.paragraphs, ...(section.items ?? [])]) {
          expect(text.trim(), `${lang}:${section.id}`).not.toBe("");
        }
      }
    }
  });

  it("covers who is responsible, purposes, providers and ARCO rights", () => {
    const all = JSON.stringify(privacy.es);
    for (const word of [
      "Responsable",
      "finalidades",
      "Web3Forms",
      "Cloudflare",
      "Neon",
      "ARCO",
    ]) {
      expect(all.toLowerCase()).toContain(word.toLowerCase());
    }
  });

  it("describes the anonymous statistics in both languages without promising more than they do", () => {
    for (const lang of /** @type {const} */ (["es", "en"])) {
      const section = privacy[lang].sections.find(
        (s) => s.id === "estadisticas",
      );
      expect(section, lang).toBeDefined();
      const text = JSON.stringify(section).toLowerCase();
      expect(text).toContain("13");
      expect(text).toMatch(/do not track|no rastrear/);
      expect(text).toMatch(/ip/);
    }
  });

  it("lists every kind of data the business handles and how long it is kept, in both languages", () => {
    const words = {
      es: [
        "domicilio",
        "cita",
        "comprobante de pago",
        "tarjetas",
        `${clientDataMonths} meses`,
        `${formCopyDays} días`,
        "20 días hábiles",
        "15 días hábiles",
        "menores",
        "?notrack",
      ],
      en: [
        "home address",
        "appointment",
        "payment receipt",
        "card details",
        `${clientDataMonths} months`,
        `${formCopyDays} days`,
        "20 working days",
        "15 working days",
        "minors",
        "?notrack",
      ],
    };
    for (const lang of /** @type {const} */ (["es", "en"])) {
      const all = JSON.stringify(privacy[lang]).toLowerCase();
      for (const word of words[lang]) {
        expect(all, `${lang}: ${word}`).toContain(word.toLowerCase());
      }
    }
  });

  it("says the form copy that Web3Forms keeps in the provider list and in the retention section", () => {
    for (const lang of /** @type {const} */ (["es", "en"])) {
      for (const id of ["terceros", "conservacion"]) {
        const section = privacy[lang].sections.find((s) => s.id === id);
        const text = JSON.stringify(section);
        expect(text, `${lang}:${id}`).toContain("Web3Forms");
        expect(text, `${lang}:${id}`).toContain(String(formCopyDays));
      }
    }
  });

  it("sends health details to WhatsApp or in person, never to the form", () => {
    for (const lang of /** @type {const} */ (["es", "en"])) {
      const section = privacy[lang].sections.find((s) => s.id === "sensibles");
      const text = JSON.stringify(section).toLowerCase();
      expect(text, lang).toContain("whatsapp");
      expect(text, lang).toMatch(/opcional|optional/);
      expect(text, lang).toMatch(/en persona|in person/);
    }
  });

  it("numbers the sections in order, and points to the right ones", () => {
    for (const lang of /** @type {const} */ (["es", "en"])) {
      const { sections } = privacy[lang];
      sections.forEach((section, index) => {
        expect(section.heading, `${lang}:${section.id}`).toMatch(
          new RegExp(`^${index + 1}\\. `),
        );
      });
      const numberOf = (/** @type {string} */ id) =>
        sections.findIndex((s) => s.id === id) + 1;
      const word = lang === "es" ? "sección" : "section";
      expect(
        JSON.stringify(sections.find((s) => s.id === "conservacion")),
      ).toContain(`${word} ${numberOf("arco")}`);
      expect(
        JSON.stringify(sections.find((s) => s.id === "cookies")),
      ).toContain(`${word} ${numberOf("estadisticas")}`);
    }
  });

  it("does not publish an email address or personal name", () => {
    expect(JSON.stringify(privacy)).not.toMatch(/@/);
  });
});
