/**
 * Previous/next buttons for the scroll-snap rows of cards: the services on phones
 * (`Services.astro`) and the testimonials at every screen size, with wrap-around
 * (`Testimonials.astro`). The row scrolls on its own with touch, trackpad or keyboard focus; the
 * buttons move it one card at a time. At each end a button is marked `aria-disabled` instead of
 * `disabled`, so a keyboard user who is on it keeps the focus. Taken from the Carpentry site.
 * @module scripts/carousel
 */

/**
 * Distance between the start of two cards.
 * @param {HTMLElement} track - The element that scrolls.
 * @returns {number} Pixels to move for one card.
 */
function cardStep(track) {
  // The cards can be inside a list in the scrolling element, or be its own children.
  const list = track.querySelector("[data-carousel-list]") ?? track;
  const card = list.firstElementChild;
  if (!card) return track.clientWidth;
  const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
  return card.getBoundingClientRect().width + gap;
}

/**
 * Wires every `[data-carousel]` inside `root`: it needs a `[data-carousel-track]` (the element
 * that scrolls) and two buttons, `[data-carousel-prev]` and `[data-carousel-next]`. With
 * `data-carousel-loop`, the buttons wrap around (forward at the end goes back to the first card,
 * back at the start goes to the last) instead of turning off; this needs no copied cards, so a
 * screen reader still meets each card once.
 * @param {ParentNode} [root] - Where to look for carousels.
 * @returns {void}
 */
export function initCarousels(root = document) {
  for (const carousel of root.querySelectorAll("[data-carousel]")) {
    /** @type {HTMLElement | null} */
    const track = carousel.querySelector("[data-carousel-track]");
    /** @type {HTMLButtonElement | null} */
    const prev = carousel.querySelector("[data-carousel-prev]");
    /** @type {HTMLButtonElement | null} */
    const next = carousel.querySelector("[data-carousel-next]");
    // Each section with a carousel calls this for the whole page: wire each one only once.
    if (
      !track ||
      !prev ||
      !next ||
      carousel.hasAttribute("data-carousel-ready")
    )
      continue;
    carousel.setAttribute("data-carousel-ready", "");

    const loop = carousel.hasAttribute("data-carousel-loop");
    const maxScroll = () => track.scrollWidth - track.clientWidth;
    const atStart = () => track.scrollLeft <= 1;
    const atEnd = () => track.scrollLeft >= maxScroll() - 1;
    const fits = () => maxScroll() <= 1;

    const update = () => {
      prev.setAttribute("aria-disabled", String(loop ? fits() : atStart()));
      next.setAttribute("aria-disabled", String(loop ? fits() : atEnd()));
    };

    /**
     * Goes to the card before or after the one the row is closest to, so two quick clicks land
     * two cards away even while the first smooth scroll is still running.
     * @param {number} direction - -1 for back, 1 for forward.
     */
    const move = (direction) => {
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const behavior = reduce ? "auto" : "smooth";
      const blocked = direction < 0 ? atStart() : atEnd();
      if (blocked && (!loop || fits())) return;
      if (blocked) {
        track.scrollTo({ left: direction < 0 ? maxScroll() : 0, behavior });
        return;
      }
      const step = cardStep(track);
      const index = Math.round(track.scrollLeft / step) + direction;
      track.scrollTo({ left: Math.max(0, index * step), behavior });
    };

    prev.addEventListener("click", () => move(-1));
    next.addEventListener("click", () => move(1));
    track.addEventListener("scroll", update, { passive: true });
    // ResizeObserver also sees late fonts or images that change the row; jsdom lacks it.
    if (typeof ResizeObserver === "function") {
      new ResizeObserver(update).observe(track);
    } else {
      window.addEventListener("resize", update);
    }
    update();
  }
}
