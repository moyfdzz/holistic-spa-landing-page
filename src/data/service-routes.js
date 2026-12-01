/**
 * Addresses of the service pages in each language. Plain data with no images, so the language
 * helpers (also used by the contact form island) can read it without loading the catalog.
 * @module data/service-routes
 */

/**
 * @typedef {object} ServiceRoute
 * @property {string} id - The id of the service in `services.js`.
 * @property {string} es - Last part of the Spanish address; the same as the service's `slug`.
 * @property {string} en - Last part of the English address.
 */

/** @type {ServiceRoute[]} */
export const serviceRoutes = [
  { id: "relaxing", es: "relajante", en: "relaxing" },
  { id: "decontracting", es: "descontracturante", en: "deep-tissue" },
  { id: "lymphatic", es: "linfatico", en: "lymphatic-drainage" },
  { id: "shiatsu", es: "shiatsu", en: "shiatsu" },
  { id: "sport", es: "deportivo", en: "sports" },
  {
    id: "deepFacial",
    es: "facial-limpieza-profunda",
    en: "deep-cleansing-facial",
  },
  {
    id: "moisturizingFacial",
    es: "facial-hidratante",
    en: "moisturizing-facial",
  },
  { id: "prenatal", es: "prenatal", en: "prenatal" },
  { id: "craniofacial", es: "craneofacial", en: "craniofacial" },
  { id: "reflexology", es: "reflexologia", en: "reflexology" },
];

/** Folder of the service pages in each language, without the `/en` of English. */
export const serviceFolders = /** @type {const} */ ({
  es: "/servicios",
  en: "/services",
});

/**
 * Path of a service page, without the language prefix (`getLocalizedPath` adds it).
 * @param {ServiceRoute} route - The route of the service.
 * @param {"es" | "en"} lang - The language.
 * @returns {string} For example `/servicios/relajante` or `/services/relaxing`.
 */
export function serviceRoutePath(route, lang) {
  return `${serviceFolders[lang]}/${route[lang]}`;
}
