import { describe, expect, it } from "vitest";
import {
  assertFormKey,
  buildChecks,
  isPublishingBuild,
} from "./buildChecks.js";

describe("build checks", () => {
  it("knows a Cloudflare build from a local one", () => {
    expect(isPublishingBuild({ WORKERS_CI: "1" })).toBe(true);
    expect(isPublishingBuild({ CI: "true" })).toBe(false);
    expect(isPublishingBuild({})).toBe(false);
  });

  it("stops a build to publish that has no form key, and names the variable", () => {
    for (const key of [undefined, "", "   "]) {
      expect(() =>
        assertFormKey({ WORKERS_CI: "1", PUBLIC_WEB3FORMS_ACCESS_KEY: key }),
      ).toThrow(/PUBLIC_WEB3FORMS_ACCESS_KEY is missing/);
    }
  });

  it("lets a build to publish with the key go on", () => {
    expect(() =>
      assertFormKey({ WORKERS_CI: "1", PUBLIC_WEB3FORMS_ACCESS_KEY: "a-key" }),
    ).not.toThrow();
  });

  it("lets local and GitHub builds go on without the key", () => {
    expect(() => assertFormKey({})).not.toThrow();
    expect(() => assertFormKey({ CI: "true" })).not.toThrow();
  });

  it("runs the check when the build starts", () => {
    const start = /** @type {() => void} */ (
      buildChecks({ WORKERS_CI: "1" }).hooks["astro:build:start"]
    );
    expect(start).toThrow(/is missing/);
  });
});
