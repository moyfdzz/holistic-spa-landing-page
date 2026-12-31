/**
 * Helpers for search engine and social sharing data.
 * @module utils/seo
 */
import { site as siteConfig } from "../config/site.js";
import { defaultLang, getLocalizedPath, languages } from "../i18n/utils.js";

/**
 * Municipalities where the service is offered, with or without an extra charge.
 * The same list as the visible text (`coverageText`), so Google reads what visitors read.
 */
export const serviceAreaCities = [
  ...siteConfig.coverage.included,
  ...siteConfig.coverage.extraCharge,
];

/** Longest title a search result shows whole; a longer one is cut. */
export const MAX_TITLE_LENGTH = 60;

/** Longest description a search result shows whole. */
export const MAX_DESCRIPTION_LENGTH = 155;

/**
 * Writes the title of a page with the name of the business after it, or alone when both
 * together would be cut in the search results.
 * @param {string} title - The title of the page, for example `Masaje relajante a domicilio en Monterrey`.
 * @param {string} name - The name of the business.
 * @returns {string} `title | name`, or only the title when that is over the limit.
 */
export function pageTitle(title, name) {
  const full = `${title} | ${name}`;
  return full.length <= MAX_TITLE_LENGTH ? full : title;
}

/**
 * Builds a full web address for a path of the site.
 * @param {string} path - A path starting with `/`, for example `/en/contact`.
 * @param {string} base - The site address, for example `https://example.com`.
 * @returns {string} The full address.
 */
export function absoluteUrl(path, base) {
  return new URL(path, base).href;
}

/**
 * Removes the trailing slash of a path, except for the home page.
 * @param {string} path - A path starting with `/`.
 * @returns {string} The path without a trailing slash (`/` stays `/`).
 */
export function trimTrailingSlash(path) {
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

/**
 * Gives the public address of a page from the path Astro reports: the build writes
 * `contact.html`, which is served at `/contact`, so the `.html` ending is dropped.
 * @param {string} path - A path starting with `/`, such as `/contact.html`.
 * @returns {string} The path without `.html` or a trailing slash (`/` stays `/`).
 */
export function publicPath(path) {
  return trimTrailingSlash(path.replace(/\.html$/, ""));
}

/**
 * Lists the addresses of a page in every language, plus the one for everybody else
 * (`x-default`, the Spanish page). The page head and the sitemap both use this list,
 * so search engines read the same in the two places.
 * @param {string} path - Public path of the page, in either language.
 * @param {string} base - The site address, for example `https://example.com`.
 * @returns {{ lang: import("../i18n/utils.js").Lang | "x-default", url: string }[]} One entry per language, then `x-default`.
 */
export function languageAlternates(path, base) {
  const addressIn = (/** @type {import("../i18n/utils.js").Lang} */ lang) =>
    absoluteUrl(getLocalizedPath(path, lang), base);
  return [
    ...languages.map((lang) => ({ lang, url: addressIn(lang) })),
    { lang: /** @type {const} */ ("x-default"), url: addressIn(defaultLang) },
  ];
}

/**
 * Builds the structured data (schema.org) that describes the business for Google.
 * @param {object} options - What to describe.
 * @param {"es" | "en"} options.lang - Language of the texts.
 * @param {{ name: string, phone: string, hours: { opens: string, closes: string }, foundedYear: number, therapist: { name: string }, url: string, socials: { instagram: string, facebook: string }, city: string, region: string }} options.site - The site configuration.
 * @param {{ name: string, description: string }[]} options.services - The services, already in the right language.
 * @param {string} options.description - Short description of the business.
 * @returns {Record<string, unknown>} The JSON-LD object.
 */
export function buildLocalBusiness({ lang, site, services, description }) {
  return {
    "@context": "https://schema.org",
    "@type": "HealthAndBeautyBusiness",
    "@id": `${site.url}/#business`,
    name: site.name,
    url: site.url,
    description,
    logo: absoluteUrl("/icon-512.png", site.url),
    image: absoluteUrl("/og-image.jpg", site.url),
    telephone: site.phone,
    foundingDate: String(site.foundedYear),
    // Name only: no photo or other personal data (REL-80).
    // The therapist founded the business and is who attends (owner, 2026-12-28).
    founder: { "@type": "Person", name: site.therapist.name },
    employee: { "@type": "Person", name: site.therapist.name },
    address: {
      "@type": "PostalAddress",
      addressLocality: site.city,
      addressRegion: "Nuevo León",
      addressCountry: "MX",
    },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: site.hours.opens,
      closes: site.hours.closes,
    },
    areaServed: serviceAreaCities.map((name) => ({ "@type": "City", name })),
    sameAs: [site.socials.instagram, site.socials.facebook],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: lang === "es" ? "Servicios" : "Services",
      itemListElement: services.map((service) => ({
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: service.name,
          description: service.description,
        },
      })),
    },
  };
}

/**
 * Builds the structured data of one service page: the service, offered by the business of
 * `buildLocalBusiness` (same `@id`) in the towns it serves. That full object is only on the home
 * pages, so the provider repeats its phone and address here. No price: the site never shows one.
 * @param {object} options - What to describe.
 * @param {{ name: string, url: string, phone: string, city: string }} options.site - The site configuration.
 * @param {{ name: string, description: string }} options.service - The service, in the page's language.
 * @param {string} options.path - Public path of the page, for example `/servicios/relajante`.
 * @returns {Record<string, unknown>} The JSON-LD object.
 */
export function buildService({ site, service, path }) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.description,
    url: absoluteUrl(path, site.url),
    provider: {
      "@type": "HealthAndBeautyBusiness",
      "@id": `${site.url}/#business`,
      name: site.name,
      url: site.url,
      telephone: site.phone,
      address: {
        "@type": "PostalAddress",
        addressLocality: site.city,
        addressRegion: "Nuevo León",
        addressCountry: "MX",
      },
    },
    areaServed: serviceAreaCities.map((name) => ({ "@type": "City", name })),
  };
}

/**
 * Builds the breadcrumb trail of a page for Google, from the home page to the page itself.
 * @param {{ name: string, path: string }[]} items - The steps, in order, with public paths.
 * @param {string} base - The site address.
 * @returns {Record<string, unknown>} The JSON-LD object.
 */
export function buildBreadcrumbs(items, base) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, base),
    })),
  };
}

/**
 * Turns data into JSON that is safe to place inside a `<script>` tag: every `<`
 * is written as `\u003c`, so no value can ever close the tag or open another one.
 * Parsing the result gives back exactly the same data.
 * @param {unknown} data - The structured data to write.
 * @returns {string} JSON text without any `<` character.
 */
export function toSafeJson(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
