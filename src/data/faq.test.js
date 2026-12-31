import { describe, expect, it } from "vitest";
import { faq } from "./faq.js";
import { services } from "./services.js";

describe("faq data", () => {
  it("has unique ids", () => {
    expect(new Set(faq.map((item) => item.id)).size).toBe(faq.length);
  });

  it("has a question and an answer in both languages", () => {
    for (const item of faq) {
      for (const lang of /** @type {const} */ (["es", "en"])) {
        const { question, answer } = item.text[lang];
        expect(question.trim(), `${item.id}:${lang}:question`).not.toBe("");
        expect(answer.trim(), `${item.id}:${lang}:answer`).not.toBe("");
      }
    }
  });

  it("says in both languages that there are no erotic or sexual services", () => {
    const item = faq.find((entry) => entry.id === "professional");
    expect(item?.text.es.answer).toMatch(
      /^No\. .*No realizamos masajes eróticos/,
    );
    expect(item?.text.en.answer).toMatch(
      /^No\. .*We do not provide erotic or sexual services/,
    );
  });

  it("answers the safety question with confirmed facts, not general claims", () => {
    const item = faq.find((entry) => entry.id === "safety");
    for (const lang of /** @type {const} */ (["es", "en"])) {
      const answer = item?.text[lang].answer ?? "";
      expect(answer, lang).toContain("Rocío Zárate");
      expect(answer, lang).toContain("2017");
      expect(answer, lang).toContain("1.9 m × 70 cm");
      // Training and certificates are not confirmed yet (REL-53).
      expect(answer, lang).not.toMatch(/capacita|trained|certif/i);
      // Neither is what happens when she runs late, so no promise about the hour.
      expect(answer, lang).not.toMatch(/qué hora|and when/i);
    }
  });

  it("names every service in the first answer", () => {
    const item = faq.find((entry) => entry.id === "types");
    for (const service of services) {
      // "Masaje relajante" is written "masaje relajante, descontracturante, ..." in the sentence.
      const es = service.text.es.name.replace(/^(Masaje|Facial)( de)? /, "");
      const en = service.text.en.name.replace(/ (massage|facial)$/, "");
      expect(item?.text.es.answer.toLowerCase(), service.id).toContain(
        es.toLowerCase(),
      );
      expect(item?.text.en.answer.toLowerCase(), service.id).toContain(
        en.toLowerCase(),
      );
    }
  });

  it("says that a zone charge and a cancellation charge exist", () => {
    const answer = (
      /** @type {string} */ id,
      /** @type {"es" | "en"} */ lang,
    ) => faq.find((entry) => entry.id === id)?.text[lang].answer ?? "";
    expect(answer("area", "es")).toMatch(/cargo extra.*antes de confirmar/);
    expect(answer("area", "en")).toMatch(/extra charge.*before you confirm/);
    expect(answer("changes", "es")).toMatch(
      /3 horas.*cargo si cancelas sin reagendar.*antes de confirmar/,
    );
    expect(answer("changes", "en")).toMatch(
      /3 hours.*charge only if you cancel without rescheduling.*before you confirm/,
    );
    expect(answer("price", "es")).toMatch(/total antes de confirmar/);
    expect(answer("price", "en")).toMatch(/total before you confirm/);
  });

  it("never shows an amount or payment details", () => {
    for (const item of faq) {
      for (const lang of /** @type {const} */ (["es", "en"])) {
        const { question, answer } = item.text[lang];
        const text = `${question} ${answer}`;
        expect(text, `${item.id}:${lang}`).not.toMatch(
          /\$|MXN|pesos|\b\d{3}\b(?! minut)/i,
        );
        expect(text, `${item.id}:${lang}`).not.toMatch(
          /paypal|clabe|venmo|https?:/i,
        );
      }
    }
  });

  it("asks questions as questions", () => {
    for (const item of faq) {
      expect(item.text.es.question).toMatch(/^¿.*\?$/);
      expect(item.text.en.question).toMatch(/\?$/);
    }
  });
});
