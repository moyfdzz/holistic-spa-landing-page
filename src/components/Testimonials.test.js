// @vitest-environment node
import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import Testimonials from "./Testimonials.astro";

/** @type {import("../data/testimonials.js").Testimonial[]} */
const items = [
  {
    id: "a",
    author: "A.",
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
    author: "L.",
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
    expect((await render("/", [])).trim()).toBe("");
  });

  it("shows the reviews in the list order, with an accessible rating", async () => {
    const html = await render("/", items);
    expect(html).toContain('aria-label="5 de 5 estrellas"');
    expect(html).toContain('aria-label="4 de 5 estrellas"');
    expect(html.indexOf("A.</strong>")).toBeGreaterThan(-1);
    expect(html.indexOf("A.</strong>")).toBeLessThan(
      html.indexOf("L.</strong>"),
    );
    expect(html.indexOf("Excelente servicio")).toBeLessThan(
      html.indexOf("Muy puntuales"),
    );
    expect(html).not.toContain("Traducida");
  });

  it("lets keyboard users scroll the phone carousel", async () => {
    const html = await render("/", items);
    const scroller = html.match(/<div[^>]*testimonials__scroller[^>]*>/)?.[0];
    expect(scroller).toContain('tabindex="0"');
  });

  it("shows the translation, its notice and the service name on the English page", async () => {
    const html = await render("/en/", items);
    expect(html).toContain("Excellent service, very relaxing.");
    expect(html).toContain('aria-label="5 out of 5 stars"');
    expect(html).toContain("Shiatsu");
    expect(html).toContain("Translated from Spanish");
  });
});
