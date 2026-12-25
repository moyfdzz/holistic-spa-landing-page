/**
 * Validation of the contact form. Pure functions, no browser needed.
 * @module utils/contactValidation
 */
import { useTranslations } from "../i18n/utils.js";

/** Longest message accepted, in characters. */
export const MESSAGE_MAX_LENGTH = 1000;

/** Longest name accepted, in characters. */
export const NAME_MAX_LENGTH = 100;

/**
 * @typedef {object} ContactValues
 * @property {string} name - Full name.
 * @property {string} email - Email address.
 * @property {string} phone - Phone number as typed; see {@link parsePhone}.
 * @property {string} message - Free text message.
 * @property {"email" | "whatsapp" | "phone"} method - How the person wants to be contacted.
 * @property {boolean} consent - Whether the privacy notice was accepted.
 */

/**
 * @typedef {"name" | "email" | "phone" | "message" | "consent"} ContactField
 */

/**
 * @typedef {object} ParsedPhone
 * @property {boolean} valid - Whether the text is a phone number the business can answer.
 * @property {string} number - The number to send: 10 digits for Mexico (`8180171904`), or `+` and
 * the country code for another country (`+34612345678`), followed by ` ext. N` when one was typed.
 * Empty when the text is not valid.
 */

/**
 * Mexican numbers have 10 digits and never start with 0 or 1; the legacy prefixes in front of
 * them are no longer dialled. Without the first-digit rule, `+52 1` and nine digits would pass
 * as `52` and a number that keeps the old mobile 1.
 */
const MEXICAN_PREFIXES = /^(?:044|045|01|521|52)([2-9]\d{9})$/;

/**
 * Reads a phone number as people type or paste it.
 * Invisible marks that come with a pasted number, spaces, dashes of any kind, dots, slashes and
 * parentheses are ignored. A Mexican number loses `+52`, `+52 1`, `0052`, `044`, `045` and `01`. A number of
 * another country needs `+` (or `00`) and its country code: guessing the country of a number
 * without it would send a wrong number with no error. A number made of one repeated digit is
 * refused.
 * @param {string} value - The phone number as typed.
 * @returns {ParsedPhone} Whether it is valid and the number to send.
 */
export function parsePhone(value) {
  const invalid = { valid: false, number: "" };
  // NFKC turns full-width digits into plain ones; \p{Cf} is the invisible formatting marks.
  let text = value
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .trim();

  let extension = "";
  const ext = /(?:ext\.?|extensi[oó]n|x)\s*(\d{1,6})$/i.exec(text);
  if (ext) {
    extension = ` ext. ${ext[1]}`;
    text = text.slice(0, ext.index);
  }

  // \p{Pd} is every dash (a pasted number often has a non-breaking hyphen or an en dash).
  text = text.replace(/[\s()./\p{Pd}\u2212]/gu, "");
  const international = /^(?:\+|00)(\d+)$/.exec(text);
  const digits = international ? international[1] : text;
  if (!/^\d+$/.test(digits) || /^(\d)\1*$/.test(digits)) return invalid;

  /** @type {string} */
  let number;
  const mexican = MEXICAN_PREFIXES.exec(digits);
  if (mexican) number = mexican[1];
  else if (international) {
    // E.164: at most 15 digits, and no country code starts with 0.
    if (!/^[1-9]\d{7,14}$/.test(digits) || digits.startsWith("52")) {
      return invalid;
    }
    number = `+${digits}`;
  } else if (/^[2-9]\d{9}$/.test(digits)) number = digits;
  else return invalid;

  if (/^(\d)\1*$/.test(number.replace("+", ""))) return invalid;
  return { valid: true, number: number + extension };
}

/**
 * Cleans a phone number for sending.
 * @param {string} value - The phone number as typed.
 * @returns {string} The number as {@link parsePhone} gives it, or the trimmed text when it is not valid.
 */
export function normalizePhone(value) {
  const parsed = parsePhone(value);
  return parsed.valid ? parsed.number : value.trim();
}

/**
 * Checks that an email looks like `name@domain.tld`, with no two dots in a row.
 * @param {string} value - The email.
 * @returns {boolean} True when it looks valid.
 */
export function isValidEmail(value) {
  return (
    /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(value) &&
    !value.includes("..")
  );
}

/** Endings typed by mistake for `.com`. */
const TLD_TYPOS = ["con", "cmo", "ocm", "vom", "xom", "comm"];

/** Mail providers as they are often mistyped. */
const DOMAIN_TYPOS = new Map([
  ["gmial", "gmail"],
  ["gmai", "gmail"],
  ["gamil", "gmail"],
  ["gnail", "gmail"],
  ["gmaill", "gmail"],
  ["hotmial", "hotmail"],
  ["hotmal", "hotmail"],
  ["hotnail", "hotmail"],
  ["hotmai", "hotmail"],
  ["outlok", "outlook"],
  ["outloo", "outlook"],
  ["yaho", "yahoo"],
  ["yahooo", "yahoo"],
]);

/**
 * Suggests the email the person probably meant, for common typing mistakes such as
 * `gmail.con` or `gmial.com`. Only a hint: the email as typed may be right.
 * @param {string} value - The email as typed.
 * @returns {string} The suggested email, or an empty string when there is nothing to suggest.
 */
export function suggestEmail(value) {
  const email = value.trim();
  if (!isValidEmail(email)) return "";
  const at = email.lastIndexOf("@");
  const labels = email
    .slice(at + 1)
    .toLowerCase()
    .split(".");
  if (TLD_TYPOS.includes(labels[labels.length - 1])) {
    labels[labels.length - 1] = "com";
  }
  // The provider is not always next to the ending: `gmial.com.mx`.
  const fixed = labels.map((label, index) =>
    index < labels.length - 1 ? (DOMAIN_TYPOS.get(label) ?? label) : label,
  );
  const suggestion = `${email.slice(0, at)}@${fixed.join(".")}`;
  return suggestion.toLowerCase() === email.toLowerCase() ? "" : suggestion;
}

/**
 * Validates the contact form.
 * The phone is required for WhatsApp and phone calls, the email is required for email,
 * and either one must be well formed when it is filled in.
 * @param {ContactValues} values - What the person typed.
 * @param {"es" | "en"} lang - Language of the error messages.
 * @returns {{ valid: boolean, errors: Partial<Record<ContactField, string>> }} The result and one message per wrong field.
 */
export function validateContactForm(values, lang) {
  const t = useTranslations(lang);
  /** @type {Partial<Record<ContactField, string>>} */
  const errors = {};

  const name = values.name.trim();
  if (!name) errors.name = t("contact.errors.nameRequired");
  else if (name.length > NAME_MAX_LENGTH) {
    errors.name = t("contact.errors.nameTooLong", { max: NAME_MAX_LENGTH });
  }

  const email = values.email.trim();
  if (values.method === "email" && !email) {
    errors.email = t("contact.errors.emailRequired");
  } else if (email && !isValidEmail(email)) {
    errors.email = t("contact.errors.emailInvalid");
  }

  const phone = values.phone.trim();
  if (values.method !== "email" && !phone) {
    errors.phone = t("contact.errors.phoneRequired");
  } else if (phone && !parsePhone(phone).valid) {
    errors.phone = t("contact.errors.phoneInvalid");
  }

  if (values.message.length > MESSAGE_MAX_LENGTH) {
    errors.message = t("contact.errors.messageTooLong", {
      max: MESSAGE_MAX_LENGTH,
    });
  }

  if (!values.consent) errors.consent = t("contact.errors.consentRequired");

  return { valid: Object.keys(errors).length === 0, errors };
}
