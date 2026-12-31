import { describe, expect, it } from "vitest";
import { site } from "../config/site.js";
import { services } from "../data/services.js";
import {
  absoluteUrl,
  buildBreadcrumbs,
  buildLocalBusiness,
  buildService,
  languageAlternates,
  pageTitle,
  serviceAreaCities,
  publicPath,
  trimTrailingSlash,
  toSafeJson,
} from "./seo.js";

describe("absoluteUrl", () => {
  it("joins a path to the site address", () => {
    expect(absoluteUrl("/en/contact", "https://example.com")).toBe(
      "https://example.com/en/contact",
    );
  });
});

describe("trimTrailingSlash", () => {
  it("removes the last slash except on the home page", () => {
    expect(trimTrailingSlash("/contact/")).toBe("/contact");
    expect(trimTrailingSlash("/")).toBe("/");
  });
});

describe("publicPath", () => {
  it("drops the .html ending and the trailing slash", () => {
    expect(publicPath("/contact.html")).toBe("/contact");
    expect(publicPath("/en/privacy-notice.html")).toBe("/en/privacy-notice");
    expect(publicPath("/contact/")).toBe("/contact");
  });

  it("keeps the home pages", () => {
    expect(publicPath("/")).toBe("/");
    expect(publicPath("/en/")).toBe("/en");
  });
});

describe("languageAlternates", () => {
  const base = "https://example.com";

  it("lists both languages and falls back to Spanish", () => {
    expect(languageAlternates("/en/contact", base)).toEqual([
      { lang: "es", url: `${base}/contact` },
      { lang: "en", url: `${base}/en/contact` },
      { lang: "x-default", url: `${base}/contact` },
    ]);
  });

  it("knows pages whose address changes with the language", () => {
    expect(
      languageAlternates("/aviso-de-privacidad", base).map((a) => a.url),
    ).toEqual([
      `${base}/aviso-de-privacidad`,
      `${base}/en/privacy-notice`,
      `${base}/aviso-de-privacidad`,
    ]);
  });
});

describe("buildLocalBusiness", () => {
  const data = buildLocalBusiness({
    lang: "en",
    site,
    services: services.map((s) => ({
      name: s.text.en.name,
      description: s.text.en.description,
    })),
    description: "Test description",
  });

  it("describes the business with the fields Google asks for", () => {
    expect(data["@type"]).toBe("HealthAndBeautyBusiness");
    expect(data.name).toBe(site.name);
    expect(data.telephone).toBe(site.phone);
    expect(data.foundingDate).toBe("2017");
    expect(data.sameAs).toEqual([
      site.socials.instagram,
      site.socials.facebook,
    ]);
    expect(String(data.logo)).toMatch(/^https:\/\//);
    expect(String(data.image)).toMatch(/^https:\/\//);
  });

  it("names the therapist as a person, with her name only", () => {
    expect(data.employee).toEqual({ "@type": "Person", name: "Rocío Zárate" });
  });

  it("names the therapist as the founder too, with her name only", () => {
    expect(data.founder).toEqual({ "@type": "Person", name: "Rocío Zárate" });
  });

  it("leaves out properties that a business does not have", () => {
    expect(data).not.toHaveProperty("inLanguage");
  });

  it("lists the opening hours of every day", () => {
    const hours =
      /** @type {{ dayOfWeek: string[], opens: string, closes: string }} */ (
        data.openingHoursSpecification
      );
    expect(hours.dayOfWeek).toHaveLength(7);
    expect(hours.opens).toBe(site.hours.opens);
    expect(hours.closes).toBe(site.hours.closes);
  });

  it("lists only the covered municipalities and every service", () => {
    const areas = /** @type {{ name: string }[]} */ (data.areaServed);
    expect(areas.map((a) => a.name)).toEqual(serviceAreaCities);
    expect(serviceAreaCities).toEqual([
      "Monterrey",
      "San Pedro Garza García",
      "Guadalupe",
      "Santiago",
      "Santa Catarina",
      "Apodaca",
      "San Nicolás de los Garza",
    ]);
    const catalog = /** @type {{ itemListElement: unknown[] }} */ (
      data.hasOfferCatalog
    );
    expect(catalog.itemListElement).toHaveLength(services.length);
  });

  it("can be written as JSON", () => {
    expect(() => JSON.parse(JSON.stringify(data))).not.toThrow();
  });
});

describe("toSafeJson", () => {
  it("never writes a < character, so a value cannot close the script tag", () => {
    const text = toSafeJson({ name: "</script><script>alert(1)</script>" });
    expect(text).not.toContain("<");
  });

  it("gives back exactly the same data when parsed", () => {
    const data = { a: "x < y", b: ["</b>", 2], c: { d: null } };
    expect(JSON.parse(toSafeJson(data))).toEqual(data);
  });
});

describe("buildService", () => {
  it("describes the service, offered by the business in the towns it serves", () => {
    const data = buildService({
      site,
      service: { name: "Masaje relajante", description: "Movimientos suaves." },
      path: "/servicios/relajante",
    });
    expect(data).toMatchObject({
      "@type": "Service",
      name: "Masaje relajante",
      url: `${site.url}/servicios/relajante`,
      provider: {
        "@id": `${site.url}/#business`,
        telephone: site.phone,
        address: { addressLocality: site.city },
      },
    });
    expect(data.areaServed).toHaveLength(serviceAreaCities.length);
    expect(JSON.stringify(data)).not.toMatch(/price|offers/i);
  });
});

describe("buildBreadcrumbs", () => {
  it("numbers the steps from 1 with full addresses", () => {
    expect(
      buildBreadcrumbs(
        [
          { name: "Inicio", path: "/" },
          { name: "Masaje relajante", path: "/servicios/relajante" },
        ],
        site.url,
      ).itemListElement,
    ).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Inicio",
        item: `${site.url}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Masaje relajante",
        item: `${site.url}/servicios/relajante`,
      },
    ]);
  });
});

describe("pageTitle", () => {
  it("adds the name of the business when both fit in a search result", () => {
    expect(pageTitle("Masaje relajante a domicilio en Monterrey", "Acme")).toBe(
      "Masaje relajante a domicilio en Monterrey | Acme",
    );
  });

  it("leaves the name out when the title would be cut", () => {
    const title = "Reflexología de pies y manos a domicilio en Monterrey";
    expect(pageTitle(title, "Masajes Relax")).toBe(title);
    expect(pageTitle("a".repeat(56), "b")).toHaveLength(60);
    expect(pageTitle("a".repeat(57), "b")).toHaveLength(57);
  });
});
