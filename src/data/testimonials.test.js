import { describe, expect, it } from "vitest";
import { services } from "./services.js";
import { testimonials, validateTestimonial } from "./testimonials.js";

/** @type {import("./testimonials.js").Testimonial} */
const sample = {
  id: "sample",
  author: "A.",
  rating: 5,
  originalLang: "es",
  quote: { es: "Excelente servicio.", en: "Excellent service." },
};

describe("validateTestimonial", () => {
  it("accepts a complete testimonial", () => {
    expect(validateTestimonial(sample)).toEqual([]);
  });

  it("asks for the initial of the first name only", () => {
    expect(validateTestimonial({ ...sample, author: "Ana" })).not.toEqual([]);
    expect(validateTestimonial({ ...sample, author: "A. G." })).not.toEqual([]);
    expect(validateTestimonial({ ...sample, author: "a." })).not.toEqual([]);
    expect(validateTestimonial({ ...sample, author: "Á." })).toEqual([]);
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
});
