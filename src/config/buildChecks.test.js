import { describe, expect, it } from "vitest";
import {
  assertFormKey,
  buildChecks,
  describeBuildEnvironment,
  formKeyState,
  isPublishingBuild,
  pageHasFormKey,
} from "./buildChecks.js";

const withKey = `<div data-form-key="${formKeyState("a-key")}"><form></form></div>`;
const withoutKey = `<div data-form-key="${formKeyState("")}"><form></form></div>`;
const cloudflare = { WORKERS_CI: "1" };

/**
 * A reader that gives the same page for every path.
 * @param {string} html - The page.
 * @returns {(page: string) => Promise<string>} The reader.
 */
const pages = (html) => async () => html;

describe("build checks", () => {
  it("knows a Cloudflare build from a local one", () => {
    expect(isPublishingBuild(cloudflare)).toBe(true);
    expect(isPublishingBuild({ CI: "true" })).toBe(false);
    expect(isPublishingBuild({})).toBe(false);
  });

  it("marks a page by whether its key has text", () => {
    expect(formKeyState("a-key")).toBe("set");
    expect(formKeyState("")).toBe("missing");
    expect(formKeyState("   ")).toBe("missing");
    expect(pageHasFormKey(withKey)).toBe(true);
    expect(pageHasFormKey(withoutKey)).toBe(false);
    expect(pageHasFormKey("<form></form>")).toBe(false);
  });

  it("stops a build to publish whose contact page has no key, and names the variable", async () => {
    await expect(assertFormKey(cloudflare, pages(withoutKey))).rejects.toThrow(
      /PUBLIC_WEB3FORMS_ACCESS_KEY is missing in contact\.html/,
    );
  });

  it("says what the build received, by name and never by value", async () => {
    expect(
      describeBuildEnvironment({ WORKERS_CI: "1", PUBLIC_OTHER: "x" }),
    ).toBe(
      "The build did not receive PUBLIC_WEB3FORMS_ACCESS_KEY (PUBLIC_ variables it received: PUBLIC_OTHER).",
    );
    expect(describeBuildEnvironment({})).toMatch(/it received: none\)/);
    expect(
      describeBuildEnvironment({ PUBLIC_WEB3FORMS_ACCESS_KEY: "  " }),
    ).toMatch(/with an empty value/);
    const received = describeBuildEnvironment({
      PUBLIC_WEB3FORMS_ACCESS_KEY: "a-key-value",
    });
    expect(received).toMatch(/did not reach the page/);
    expect(received).not.toContain("a-key-value");
    await expect(
      assertFormKey(
        { ...cloudflare, PUBLIC_WEB3FORMS_ACCESS_KEY: "a-key-value" },
        pages(withoutKey),
      ),
    ).rejects.toThrow(/^The build received PUBLIC_WEB3FORMS_ACCESS_KEY, but/);
  });

  it("checks the page of each language", async () => {
    /** @type {string[]} */
    const read = [];
    await expect(
      assertFormKey(cloudflare, async (page) => {
        read.push(page);
        return page.startsWith("en/") ? withoutKey : withKey;
      }),
    ).rejects.toThrow(/missing in en\/contact\.html/);
    expect(read).toEqual(["contact.html", "en/contact.html"]);
  });

  it("stops a build to publish whose contact page cannot be read", async () => {
    await expect(
      assertFormKey(cloudflare, async () => {
        throw new Error("no such file");
      }),
    ).rejects.toThrow(/could not read contact\.html/);
  });

  it("lets a build to publish with the key go on", async () => {
    await expect(
      assertFormKey(cloudflare, pages(withKey)),
    ).resolves.toBeUndefined();
  });

  it("lets local and GitHub builds go on without the key, without reading pages", async () => {
    const never = async () => {
      throw new Error("must not read");
    };
    await expect(assertFormKey({}, never)).resolves.toBeUndefined();
    await expect(assertFormKey({ CI: "true" }, never)).resolves.toBeUndefined();
  });

  it("reads the pages from the folder of the build when it ends", async () => {
    /** @type {string[]} */
    const read = [];
    const done = /** @type {(options: { dir: URL }) => Promise<void>} */ (
      /** @type {unknown} */ (
        buildChecks(cloudflare, async (file) => {
          read.push(file.href);
          return withKey;
        }).hooks["astro:build:done"]
      )
    );
    await done({ dir: new URL("file:///site/dist/client/") });
    expect(read).toEqual([
      "file:///site/dist/client/contact.html",
      "file:///site/dist/client/en/contact.html",
    ]);
  });
});
