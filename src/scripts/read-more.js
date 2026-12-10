/**
 * "Read more" for long texts in a card (the testimonials). Each `[data-read-more]` holds a
 * `[data-read-more-text]` and a `[data-read-more-toggle]` button. The script clamps the text
 * (the `is-clamped` class, whose line count lives in the CSS) and shows the button only when the
 * clamp actually hides something, so a short text never gets a useless button. Without the
 * script the whole text shows and the button stays hidden.
 * @module scripts/read-more
 */

/**
 * Cards in a row of the same height (`[data-read-more-group]`) would all grow with the one that
 * opens. While one is open, the row keeps the height its cards have when closed (`--row-height`)
 * and stops stretching (`has-expanded`), so only the opened card grows. The height is measured
 * with every text clamped for a moment, so it stays right after a resize or a rotation.
 * @param {HTMLElement} group - The row of cards.
 * @returns {void}
 */
function fixRowHeight(group) {
  const open = [
    ...group.querySelectorAll("[data-read-more-text]:not(.is-clamped)"),
  ];
  const openAny =
    group.querySelector('[data-read-more-toggle][aria-expanded="true"]') !==
    null;
  open.forEach((text) => text.classList.add("is-clamped"));
  group.classList.remove("has-expanded");
  group.style.removeProperty("--row-height");
  /** @type {HTMLElement | null} */
  const card = group.querySelector("[data-read-more]");
  if (openAny && card) {
    group.style.setProperty("--row-height", `${card.offsetHeight}px`);
    group.classList.add("has-expanded");
  }
  open.forEach((text) => text.classList.remove("is-clamped"));
}

/** Groups that already listen for resizes. */
const watchedGroups = new WeakSet();

/**
 * Wires every `[data-read-more]` inside `root`, each one only once.
 * @param {ParentNode} [root] - Where to look.
 * @returns {void}
 */
export function initReadMore(root = document) {
  for (const box of root.querySelectorAll("[data-read-more]")) {
    /** @type {HTMLElement | null} */
    const text = box.querySelector("[data-read-more-text]");
    /** @type {HTMLButtonElement | null} */
    const toggle = box.querySelector("[data-read-more-toggle]");
    if (!text || !toggle || box.hasAttribute("data-read-more-ready")) continue;
    box.setAttribute("data-read-more-ready", "");

    /** @type {HTMLElement | null} */
    const group = box.closest("[data-read-more-group]");
    if (group && !watchedGroups.has(group)) {
      watchedGroups.add(group);
      window.addEventListener("resize", () => {
        if (group.classList.contains("has-expanded")) fixRowHeight(group);
      });
    }

    const labels = {
      more: toggle.dataset.labelMore ?? toggle.textContent ?? "",
      less: toggle.dataset.labelLess ?? toggle.textContent ?? "",
    };

    /** @param {boolean} expanded - Whether the whole text shows. */
    const render = (expanded) => {
      toggle.setAttribute("aria-expanded", String(expanded));
      if (group) fixRowHeight(group);
      text.classList.toggle("is-clamped", !expanded);
      toggle.textContent = expanded ? labels.less : labels.more;
    };

    // Measured clamped: the button is needed only when the clamp hides lines.
    const measure = () => {
      if (toggle.getAttribute("aria-expanded") === "true") return;
      text.classList.add("is-clamped");
      toggle.hidden = text.scrollHeight <= text.clientHeight + 1;
    };

    toggle.addEventListener("click", () => {
      render(toggle.getAttribute("aria-expanded") !== "true");
    });

    render(false);
    measure();
    // The card width changes with the screen, and so does the number of lines.
    if (typeof ResizeObserver === "function") {
      new ResizeObserver(measure).observe(text);
    } else {
      window.addEventListener("resize", measure);
    }
    // A clamped box keeps its height when the web font arrives and the lines rewrap, so the
    // observer does not fire: measure again once the fonts are in.
    document.fonts?.ready.then(measure);
  }
}
