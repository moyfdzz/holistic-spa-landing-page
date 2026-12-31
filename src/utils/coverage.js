/**
 * The sentence that says where the service is offered.
 * @module utils/coverage
 */
import { site } from "../config/site.js";
import { useTranslations } from "../i18n/utils.js";

/**
 * Joins names the way a sentence lists them: `A, B y C` in Spanish, `A, B and C` in English.
 * @param {string[]} items - The names, in order.
 * @param {"es" | "en"} lang - Language of the joining word.
 * @returns {string} The list as text; one name alone is returned as it is.
 */
export function joinList(items, lang) {
  if (items.length < 2) return items.join("");
  const word = lang === "es" ? "y" : "and";
  return `${items.slice(0, -1).join(", ")} ${word} ${items[items.length - 1]}`;
}

/**
 * Writes a place of `site` (its area or region) for a language: the country is "México" in the
 * business data and "Mexico" in English.
 * @param {string} place - The place as written in `site`, for example `Nuevo León, México`.
 * @param {"es" | "en"} lang - Language of the page.
 * @returns {string} The place for that language.
 */
export function placeName(place, lang) {
  return lang === "en" ? place.replace(/México$/, "Mexico") : place;
}

/**
 * Says which municipalities are covered, and in words that some zones have an extra charge.
 * The charge is its own sentence because it is not only for the second group: part of Santiago
 * has one too. No amount: the site never shows prices. The home page, the contact page and the FAQ all
 * use this sentence, built from the list that the structured data uses.
 * @param {"es" | "en"} lang - Language of the sentence.
 * @param {{ included: string[], extraCharge: string[] }} [coverage] - The municipalities. Defaults to the site's.
 * @returns {string} The sentence.
 */
export function coverageText(lang, coverage = site.coverage) {
  return useTranslations(lang)("coverage.text", {
    included: joinList(coverage.included, lang),
    extraCharge: joinList(coverage.extraCharge, lang),
  });
}
