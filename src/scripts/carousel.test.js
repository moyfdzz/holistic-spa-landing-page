import { beforeEach, describe, expect, it, vi } from "vitest";
import { initCarousels } from "./carousel.js";

/**
 * Builds a carousel like the one of the services (a scrolling element with a list inside), with
 * fixed sizes, since jsdom does no layout.
 * @param {{ scrollLeft?: number, reduce?: boolean, loop?: boolean, scrollWidth?: number }} [options] - Start position, motion setting, wrap-around and row width.
 * @returns {{ track: HTMLElement, prev: HTMLButtonElement, next: HTMLButtonElement, scrollTo: import("vitest").Mock }} The parts.
 */
function setup({
  scrollLeft = 0,
  reduce = false,
  loop = false,
  scrollWidth = 900,
} = {}) {
  document.body.innerHTML = `
    <div data-carousel ${loop ? "data-carousel-loop" : ""}>
      <button data-carousel-prev></button>
      <button data-carousel-next></button>
      <div data-carousel-track>
        <ul data-carousel-list><li></li><li></li><li></li></ul>
      </div>
    </div>`;
  const track = /** @type {HTMLElement} */ (
    document.querySelector("[data-carousel-track]")
  );
  Object.defineProperty(track, "scrollWidth", { value: scrollWidth });
  Object.defineProperty(track, "clientWidth", { value: 300 });
  track.scrollLeft = scrollLeft;
  const list = /** @type {HTMLElement} */ (
    document.querySelector("[data-carousel-list]")
  );
  const card = /** @type {HTMLElement} */ (list.firstElementChild);
  card.getBoundingClientRect = () => /** @type {DOMRect} */ ({ width: 280 });
  list.style.columnGap = "20px";
  const scrollTo = vi.fn();
  track.scrollTo = scrollTo;
  window.matchMedia = /** @type {typeof window.matchMedia} */ (
    /** @type {unknown} */ (vi.fn(() => ({ matches: reduce })))
  );
  initCarousels();
  return {
    track,
    prev: /** @type {HTMLButtonElement} */ (
      document.querySelector("[data-carousel-prev]")
    ),
    next: /** @type {HTMLButtonElement} */ (
      document.querySelector("[data-carousel-next]")
    ),
    scrollTo,
  };
}

describe("carousel", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("marks the back button off at the start and the forward button off at the end, without disabling them", () => {
    const start = setup();
    expect(start.prev.getAttribute("aria-disabled")).toBe("true");
    expect(start.next.getAttribute("aria-disabled")).toBe("false");
    expect(start.prev.disabled).toBe(false);

    const end = setup({ scrollLeft: 600 });
    expect(end.prev.getAttribute("aria-disabled")).toBe("false");
    expect(end.next.getAttribute("aria-disabled")).toBe("true");
    expect(end.next.disabled).toBe(false);
  });

  it("goes to the next or previous card (its width plus the gap of the list), smoothly", () => {
    const { next, prev, scrollTo } = setup({ scrollLeft: 300 });
    next.click();
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 600,
      behavior: "smooth",
    });
    prev.click();
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "smooth" });
  });

  it("counts from the nearest card, so a click during a scroll still lands on a card", () => {
    const { next, scrollTo } = setup({ scrollLeft: 160 });
    next.click();
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 600,
      behavior: "smooth",
    });
  });

  it("does nothing when a button that is off is pressed", () => {
    const { prev, scrollTo } = setup();
    prev.click();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("jumps without animation when the user asks for reduced motion", () => {
    const { next, scrollTo } = setup({ reduce: true });
    next.click();
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 300, behavior: "auto" });
  });

  it("updates the buttons when the row scrolls", () => {
    const { track, prev } = setup();
    track.scrollLeft = 200;
    track.dispatchEvent(new Event("scroll"));
    expect(prev.getAttribute("aria-disabled")).toBe("false");
  });

  it("with loop, keeps both buttons on and wraps around at each end", () => {
    const end = setup({ loop: true, scrollLeft: 600 });
    expect(end.next.getAttribute("aria-disabled")).toBe("false");
    end.next.click();
    expect(end.scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      behavior: "smooth",
    });

    const start = setup({ loop: true });
    expect(start.prev.getAttribute("aria-disabled")).toBe("false");
    start.prev.click();
    expect(start.scrollTo).toHaveBeenLastCalledWith({
      left: 600,
      behavior: "smooth",
    });
  });

  it("with loop, still moves one card at a time in the middle", () => {
    const { next, scrollTo } = setup({ loop: true, scrollLeft: 300 });
    next.click();
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 600,
      behavior: "smooth",
    });
  });

  it("with loop, turns both buttons off when every card fits", () => {
    const { prev, next, scrollTo } = setup({ loop: true, scrollWidth: 300 });
    expect(prev.getAttribute("aria-disabled")).toBe("true");
    expect(next.getAttribute("aria-disabled")).toBe("true");
    next.click();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("wires a carousel only once when several sections call it", () => {
    const { next, scrollTo } = setup({ scrollLeft: 300 });
    initCarousels();
    next.click();
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("skips a carousel that is missing a part", () => {
    document.body.innerHTML =
      "<div data-carousel><div data-carousel-track></div></div>";
    expect(() => initCarousels()).not.toThrow();
  });
});
