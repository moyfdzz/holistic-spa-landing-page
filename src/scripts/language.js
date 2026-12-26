/**
 * Language switcher behavior: keeps the `#section` and the chosen service when switching language,
 * remembers the visitor's choice, and offers English once to visitors whose
 * browser is in English. It never redirects on its own.
 * @module scripts/language
 */

const STORAGE_KEY = "lang";

/**
 * Reads the saved language choice.
 * @returns {string | null} The saved language code, or null when none is saved or storage is blocked.
 */
export function getSavedLang() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Saves the language choice. Does nothing when storage is blocked.
 * @param {string} lang - The language code to remember.
 */
export function saveLang(lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Private windows or blocked storage: the choice just is not remembered.
  }
}

/**
 * Adds the service chosen in the address (`?service=`) and the `#section` to a language
 * link, so the other language opens with the same service and in the same place.
 * @param {string} href - The address of the link, as written in the page.
 * @param {string} search - The query of the current address, for example `?service=shiatsu`.
 * @param {string} hash - The section of the current address, for example `#faq`.
 * @returns {string} The address to go to.
 */
export function withServiceAndSection(href, search, hash) {
  const [address, ownSection] = href.split("#");
  const [path, ownQuery = ""] = address.split("?");
  const query = new URLSearchParams(ownQuery);
  const service = new URLSearchParams(search).get("service");
  if (service) query.set("service", service);
  else query.delete("service");
  const text = query.toString();
  const section = hash || (ownSection ? `#${ownSection}` : "");
  return path + (text ? `?${text}` : "") + section;
}

/**
 * Wires up the language links and the English suggestion.
 * @param {Document} [root] - The document to work on.
 * @param {string} [browserLanguage] - The browser language, for example `en-US`.
 * @returns {{ links: number, suggested: boolean }} How many links were set up and whether the suggestion was shown.
 */
export function initLanguage(
  root = document,
  browserLanguage = globalThis.navigator?.language ?? "",
) {
  const links = Array.from(root.querySelectorAll("[data-lang-link]"));

  links.forEach((link) => {
    const base = link.getAttribute("href") ?? "";
    /** Points the link at the same service and section as the current address. */
    const follow = () => {
      const location = root.defaultView?.location;
      link.setAttribute(
        "href",
        withServiceAndSection(
          base,
          location?.search ?? "",
          location?.hash ?? "",
        ),
      );
    };
    follow();
    link.addEventListener("click", () => {
      // The contact form changes the service in the address after the page loaded.
      follow();
      saveLang(link.getAttribute("data-lang-link") ?? "");
    });
  });

  const suggestion = root.querySelector("[data-lang-suggest]");
  const shouldSuggest =
    suggestion !== null &&
    getSavedLang() === null &&
    browserLanguage.toLowerCase().startsWith("en");
  if (suggestion && shouldSuggest) {
    suggestion.removeAttribute("hidden");
    suggestion
      .querySelector("[data-lang-dismiss]")
      ?.addEventListener("click", () => {
        saveLang("es");
        suggestion.setAttribute("hidden", "");
      });
  }

  return {
    links: links.length,
    suggested: Boolean(suggestion && shouldSuggest),
  };
}
