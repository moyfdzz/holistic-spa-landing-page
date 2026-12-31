import { describe, expect, it } from "vitest";
import { services } from "./services.js";
import {
  isShortQuote,
  SHORT_QUOTE_MAX,
  testimonials,
  validateTestimonial,
} from "./testimonials.js";

describe("isShortQuote", () => {
  it("is true up to the limit, ignoring spaces at the ends", () => {
    expect(isShortQuote("Excelente servicio")).toBe(true);
    expect(isShortQuote(` ${"a".repeat(SHORT_QUOTE_MAX)} `)).toBe(true);
    expect(isShortQuote("a".repeat(SHORT_QUOTE_MAX + 1))).toBe(false);
  });
});

/** @type {import("./testimonials.js").Testimonial} */
const sample = {
  id: "sample",
  rating: 5,
  originalLang: "es",
  quote: { es: "Excelente servicio.", en: "Excellent service." },
};

describe("validateTestimonial", () => {
  it("accepts a complete testimonial", () => {
    expect(validateTestimonial(sample)).toEqual([]);
  });

  it("refuses anything about the author, even an initial", () => {
    for (const author of ["Ana", "A.", ""]) {
      const withAuthor = /** @type {typeof sample} */ (
        /** @type {unknown} */ ({ ...sample, author })
      );
      expect(validateTestimonial(withAuthor), author).not.toEqual([]);
    }
  });

  it("checks the original language, the rating and both texts", () => {
    expect(
      validateTestimonial({
        ...sample,
        originalLang: /** @type {"es"} */ (/** @type {unknown} */ ("ES")),
      }),
    ).not.toEqual([]);
    expect(validateTestimonial({ ...sample, rating: 6 })).not.toEqual([]);
    expect(validateTestimonial({ ...sample, rating: 4.5 })).not.toEqual([]);
    expect(
      validateTestimonial({ ...sample, quote: { es: "Hola", en: " " } }),
    ).not.toEqual([]);
    const missing = /** @type {typeof sample} */ (
      /** @type {unknown} */ ({ ...sample, quote: { es: "Hola" } })
    );
    expect(validateTestimonial(missing)).not.toEqual([]);
  });
});

describe("the real testimonials list", () => {
  it("only contains valid testimonials with unique ids and known services", () => {
    for (const item of testimonials) {
      expect(validateTestimonial(item), item.id).toEqual([]);
      if (item.serviceSlug) {
        expect(services.map((s) => s.slug)).toContain(item.serviceSlug);
      }
    }
    const ids = testimonials.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("starts with the review of the client of more than a year", () => {
    expect(testimonials[0].quote.es).toContain("más de un año");
  });
});
