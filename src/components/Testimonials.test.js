// @vitest-environment node
import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { site } from "../config/site.js";
import Testimonials from "./Testimonials.astro";

/** @type {import("../data/testimonials.js").Testimonial[]} */
const items = [
  {
    id: "a",
    rating: 5,
    serviceSlug: "shiatsu",
    originalLang: "es",
    quote: {
      es: "Excelente servicio, muy relajante.",
      en: "Excellent service, very relaxing.",
    },
  },
  {
    id: "b",
    rating: 4,
    originalLang: "es",
    quote: { es: "Muy puntuales.", en: "Very punctual." },
  },
];

/**
 * Renders the section for a page address.
 * @param {string} path - Page path, for example `/en/`.
 * @param {typeof items} list - The testimonials to give the component.
 * @returns {Promise<string>} The HTML.
 */
async function render(path, list) {
  const container = await AstroContainer.create();
  return container.renderToString(Testimonials, {
    props: { items: list },
    request: new Request(`http://localhost${path}`),
  });
}

describe("Testimonials", () => {
  it("renders nothing when there are no testimonials", async () => {
    // The test container still prints the module script tag; the page bundles it.
    const html = await render("/", []);
    expect(html).not.toContain("<section");
    expect(html).not.toContain("<figure");
  });

  it("shows the reviews in the list order, with an accessible rating", async () => {
    const html = await render("/", items);
    expect(html).toContain('aria-label="5 de 5 estrellas"');
    expect(html).toContain('aria-label="4 de 5 estrellas"');
    expect(html.indexOf("Excelente servicio")).toBeGreaterThan(-1);
    expect(html.indexOf("Excelente servicio")).toBeLessThan(
      html.indexOf("Muy puntuales"),
    );
    expect(html).not.toContain("Traducida");
  });

  it("says where each review comes from and nothing about its author", async () => {
    const html = await render("/", items);
    const captions = html.match(/<figcaption[\s\S]*?<\/figcaption>/g) ?? [];
    expect(captions).toHaveLength(items.length);
    for (const caption of captions) {
      expect(caption).toContain("Reseña en Google");
      expect(caption).toContain(`href="${site.googleReviewsUrl}"`);
      expect(caption).toContain('rel="noopener noreferrer"');
      // No initial such as "A." on its own.
      expect(caption.replace(/<[^>]+>/g, " ")).not.toMatch(
        /(^|\s)[A-ZÁÉÍÓÚÑ]\.(\s|$)/u,
      );
    }
    expect(await render("/en/", items)).toContain("Google review");
  });

  it("lets keyboard users scroll the carousel, whose buttons wrap around", async () => {
    const html = await render("/", items);
    const scroller = html.match(/<div[^>]*testimonials__scroller[^>]*>/)?.[0];
    expect(scroller).toContain('tabindex="0"');
    expect(html).toMatch(/data-carousel[^>]*data-carousel-loop/);
    expect(html).toContain('aria-label="Siguiente reseña"');
    expect(html).toContain('aria-label="Reseña anterior"');
  });

  it("draws the stars and the quote mark inline, so the CSS can fill them", async () => {
    const html = await render("/", items);
    const star = html.match(
      /<svg[^>]*review__star is-on[^>]*>[\s\S]*?<\/svg>/,
    )?.[0];
    const mark = html.match(/<svg[^>]*review__mark[^>]*>[\s\S]*?<\/svg>/)?.[0];
    expect(star).toContain("<path");
    expect(star).not.toContain("<use");
    expect(mark).toContain("<path");
    expect(mark).not.toContain("<use");
  });

  it("gives each review a hidden read-more button tied to its text", async () => {
    const html = await render("/", items);
    expect(html).toContain('id="review-a-text"');
    expect(html).toMatch(
      /<button[^>]*aria-controls="review-a-text"[^>]*aria-expanded="false"[^>]*hidden/,
    );
    expect(html).toContain('data-label-less="Leer menos"');
  });

  it("shows a short review large and a long one normal", async () => {
    const long = {
      ...items[1],
      id: "c",
      quote: { es: "Muy bien. ".repeat(20), en: "Very good. ".repeat(20) },
    };
    const html = await render("/", [items[0], long]);
    const cards = html.match(/<figure[^>]*class="[^"]*"/g) ?? [];
    expect(cards[0]).toContain("review--short");
    expect(cards[1]).not.toContain("review--short");
  });

  it("shows the translation, its notice and the service name on the English page", async () => {
    const html = await render("/en/", items);
    expect(html).toContain("Excellent service, very relaxing.");
    expect(html).toContain('aria-label="5 out of 5 stars"');
    expect(html).toContain("Shiatsu");
    expect(html).toContain("Translated from Spanish");
  });
});
