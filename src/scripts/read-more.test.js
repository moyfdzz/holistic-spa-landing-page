import { beforeEach, describe, expect, it } from "vitest";
import { initReadMore } from "./read-more.js";

/**
 * Builds one card with fixed sizes, since jsdom does no layout.
 * @param {{ scrollHeight: number, clientHeight: number }} sizes - Full and visible text height.
 * @returns {{ text: HTMLElement, toggle: HTMLButtonElement }} The parts.
 */
function setup({ scrollHeight, clientHeight }) {
  document.body.innerHTML = `
    <figure data-read-more>
      <blockquote data-read-more-text>Texto</blockquote>
      <button type="button" hidden data-read-more-toggle data-label-more="Leer más" data-label-less="Leer menos">Leer más</button>
    </figure>`;
  const text = /** @type {HTMLElement} */ (
    document.querySelector("[data-read-more-text]")
  );
  Object.defineProperty(text, "scrollHeight", { value: scrollHeight });
  Object.defineProperty(text, "clientHeight", { value: clientHeight });
  initReadMore();
  return {
    text,
    toggle: /** @type {HTMLButtonElement} */ (
      document.querySelector("[data-read-more-toggle]")
    ),
  };
}

describe("read more", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("clamps a long text and shows the button, closed", () => {
    const { text, toggle } = setup({ scrollHeight: 300, clientHeight: 150 });
    expect(text.classList.contains("is-clamped")).toBe(true);
    expect(toggle.hidden).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.textContent).toBe("Leer más");
  });

  it("opens and closes the text with the button, and says so", () => {
    const { text, toggle } = setup({ scrollHeight: 300, clientHeight: 150 });
    toggle.click();
    expect(text.classList.contains("is-clamped")).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.textContent).toBe("Leer menos");
    toggle.click();
    expect(text.classList.contains("is-clamped")).toBe(true);
    expect(toggle.textContent).toBe("Leer más");
  });

  it("keeps the button hidden when the whole text fits", () => {
    const { toggle } = setup({ scrollHeight: 100, clientHeight: 100 });
    expect(toggle.hidden).toBe(true);
  });

  it("in a row, keeps the row height while a card is open, so only that card grows", () => {
    document.body.innerHTML = `
      <ul data-read-more-group>
        ${[1, 2]
          .map(
            (n) => `<li><figure data-read-more>
              <p data-read-more-text>Texto ${n}</p>
              <button type="button" data-read-more-toggle data-label-more="Leer más" data-label-less="Leer menos">Leer más</button>
            </figure></li>`,
          )
          .join("")}
      </ul>`;
    for (const card of document.querySelectorAll("[data-read-more]")) {
      Object.defineProperty(card, "offsetHeight", { value: 240 });
    }
    for (const text of document.querySelectorAll("[data-read-more-text]")) {
      Object.defineProperty(text, "scrollHeight", { value: 300 });
      Object.defineProperty(text, "clientHeight", { value: 150 });
    }
    initReadMore();
    const group = /** @type {HTMLElement} */ (
      document.querySelector("[data-read-more-group]")
    );
    const [first, second] = /** @type {HTMLButtonElement[]} */ ([
      ...document.querySelectorAll("[data-read-more-toggle]"),
    ]);

    first.click();
    expect(group.classList.contains("has-expanded")).toBe(true);
    expect(group.style.getPropertyValue("--row-height")).toBe("240px");
    second.click();
    first.click();
    // The second card is still open, so the row stays fixed.
    expect(group.classList.contains("has-expanded")).toBe(true);
    second.click();
    expect(group.classList.contains("has-expanded")).toBe(false);
    expect(group.style.getPropertyValue("--row-height")).toBe("");
  });

  it("wires a card only once, so one click still opens it", () => {
    const { toggle } = setup({ scrollHeight: 300, clientHeight: 150 });
    initReadMore();
    toggle.click();
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("skips a card that is missing a part", () => {
    document.body.innerHTML =
      "<div data-read-more><p data-read-more-text></p></div>";
    expect(() => initReadMore()).not.toThrow();
  });
});
