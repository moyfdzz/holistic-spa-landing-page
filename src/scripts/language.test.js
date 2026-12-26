import { beforeEach, describe, expect, it } from "vitest";
import {
  getSavedLang,
  initLanguage,
  saveLang,
  withServiceAndSection,
} from "./language.js";

const markup = `
  <a data-lang-link="es" href="/contact">ES</a>
  <a data-lang-link="en" href="/en/contact">EN</a>
  <div data-lang-suggest hidden>
    <a data-lang-link="en" href="/en/contact">Switch</a>
    <button data-lang-dismiss>x</button>
  </div>`;

describe("initLanguage", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, "", "/contact");
    document.body.innerHTML = markup;
  });

  it("keeps the #section when switching language", () => {
    window.location.hash = "#faq";
    initLanguage(document, "es-MX");
    expect(
      document.querySelector('[data-lang-link="en"]')?.getAttribute("href"),
    ).toBe("/en/contact#faq");
  });

  it("keeps the service of the address when switching language", () => {
    window.history.replaceState({}, "", "/contact?service=shiatsu&x=1#faq");
    initLanguage(document, "es-MX");
    expect(
      document.querySelector('[data-lang-link="en"]')?.getAttribute("href"),
    ).toBe("/en/contact?service=shiatsu#faq");
  });

  it("follows a service chosen after the page loaded", () => {
    initLanguage(document, "es-MX");
    const link = document.querySelector('a[data-lang-link="en"]');
    expect(link?.getAttribute("href")).toBe("/en/contact");

    window.history.replaceState({}, "", "/contact?service=prenatal");
    link?.addEventListener("click", (event) => event.preventDefault());
    link?.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    expect(link?.getAttribute("href")).toBe("/en/contact?service=prenatal");

    window.history.replaceState({}, "", "/contact");
    link?.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    expect(link?.getAttribute("href")).toBe("/en/contact");
  });

  it("remembers the choice when a language link is clicked", () => {
    initLanguage(document, "es-MX");
    document
      .querySelector('a[data-lang-link="en"]')
      ?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    expect(getSavedLang()).toBe("en");
  });

  it("suggests English to English browsers on a first visit, without redirecting", () => {
    const result = initLanguage(document, "en-US");
    expect(result.suggested).toBe(true);
    expect(
      document.querySelector("[data-lang-suggest]")?.hasAttribute("hidden"),
    ).toBe(false);
  });

  it("does not suggest English to Spanish browsers or returning visitors", () => {
    expect(initLanguage(document, "es-MX").suggested).toBe(false);
    saveLang("es");
    expect(initLanguage(document, "en-US").suggested).toBe(false);
  });

  it("hides the suggestion for good when it is dismissed", () => {
    initLanguage(document, "en-US");
    document
      .querySelector("[data-lang-dismiss]")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(
      document.querySelector("[data-lang-suggest]")?.hasAttribute("hidden"),
    ).toBe(true);
    expect(getSavedLang()).toBe("es");
  });

  it("works when there is nothing to set up", () => {
    document.body.innerHTML = "<p>Nothing</p>";
    expect(initLanguage(document, "en")).toEqual({
      links: 0,
      suggested: false,
    });
  });
});

describe("withServiceAndSection", () => {
  it("adds the service and the section, and nothing else of the address", () => {
    expect(withServiceAndSection("/en/contact", "?service=shiatsu", "")).toBe(
      "/en/contact?service=shiatsu",
    );
    expect(withServiceAndSection("/en/", "?utm=x", "#services")).toBe(
      "/en/#services",
    );
    expect(withServiceAndSection("/en/contact", "", "")).toBe("/en/contact");
  });

  it("encodes what the address brings", () => {
    expect(withServiceAndSection("/en/contact", "?service=a%26b=c", "")).toBe(
      "/en/contact?service=a%26b%3Dc",
    );
  });

  it("keeps the section of the link when the address has none", () => {
    expect(withServiceAndSection("/en/#faq", "", "")).toBe("/en/#faq");
    expect(withServiceAndSection("/en/#faq", "", "#about")).toBe("/en/#about");
  });
});
