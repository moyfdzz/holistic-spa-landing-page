/**
 * Business data used across the site. Edit this file to change the name,
 * phone, service area or social links everywhere at once.
 * @module config/site
 */

/**
 * @typedef {object} SiteConfig
 * @property {string} name - Full business name.
 * @property {string} shortName - Short name for small spaces (app icon, tabs).
 * @property {{ es: string, en: string }} tagline - Short slogan in each language.
 * @property {string} phone - Phone number in international format, as shown to visitors.
 * @property {string} whatsapp - WhatsApp number in international format.
 * @property {string} area - Service area, as shown to visitors.
 * @property {string} city - City of the service area.
 * @property {string} region - State and country of the service area.
 * @property {{ included: string[], extraCharge: string[] }} coverage - Municipalities the therapist goes to: `included` at no extra charge, `extraCharge` with one (the amount is never shown on the site).
 * @property {{ opens: string, closes: string }} hours - Opening hours, every day, as `HH:MM` in 24-hour time.
 * @property {number} foundedYear - Year the business started.
 * @property {{ name: string }} therapist - The person who gives every massage. Name only, no photo (owner's decision, REL-80).
 * @property {{ instagram: string, facebook: string }} socials - Social media profile URLs.
 * @property {string} url - Production address of the site, without a trailing slash.
 * @property {string} [googleSiteVerification] - Verification code of Google Search Console (public by design). When empty, the tag is not added.
 * @property {string} [googleReviewsUrl] - Link to the Google reviews of the business. When empty, the "see more reviews" link is hidden.
 */

/** @type {SiteConfig} */
export const site = {
  name: "Masajes Relax Monterrey",
  shortName: "Masajes Relax",
  tagline: {
    es: "Tu momento de calma, a domicilio",
    en: "Your moment of calm, at your door",
  },
  phone: "+52 81 8017 1904",
  whatsapp: "+52 81 8017 1904",
  area: "Monterrey, Nuevo León, México",
  city: "Monterrey",
  region: "Nuevo León, México",
  // Confirmed by the owner (REL-53, again on 2026-12-30). Not covered: General Escobedo,
  // Juárez and García. Part of Santiago has an extra charge too, which is told on WhatsApp.
  coverage: {
    included: ["Monterrey", "San Pedro Garza García", "Guadalupe", "Santiago"],
    extraCharge: ["Santa Catarina", "Apodaca", "San Nicolás de los Garza"],
  },
  hours: { opens: "08:00", closes: "22:00" },
  foundedYear: 2017,
  therapist: { name: "Rocío Zárate" },
  socials: {
    instagram: "https://www.instagram.com/masajesrelax.mty/",
    facebook: "https://www.facebook.com/masajesrelax.mty",
  },
  googleSiteVerification: "7ISuWo6e5ATpM4RIkPnfSrbDnpxiW7uxlrfE9lMC9Ss",
  googleReviewsUrl:
    "https://www.google.com/maps/place/Masajes+Relax+Monterrey/@25.603307,-100.2604811,17z/data=!4m8!3m7!1s0x8662c1d87534afef:0xe0dc38f128e7d548!8m2!3d25.601836!4d-100.259279!9m1!1b1!16s%2Fg%2F11n55j_vlj",
  // Production address: the custom domain (REL-26), with www as the main address.
  url: "https://www.masajesrelaxmty.com",
};
