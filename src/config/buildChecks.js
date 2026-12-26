/**
 * Checks made when the site is built for publishing, so a missing setting stops the build
 * instead of reaching visitors.
 * @module config/buildChecks
 */

/** Name of the variable that holds the public access key of the contact form. */
export const FORM_KEY_NAME = "PUBLIC_WEB3FORMS_ACCESS_KEY";

/** The attribute the contact page writes to say whether it was built with the form key. */
export const FORM_KEY_ATTRIBUTE = "data-form-key";

/** The built contact pages, inside the folder of static files. */
export const CONTACT_PAGES = ["contact.html", "en/contact.html"];

/**
 * The value of the attribute for a page built with or without the key.
 * @param {string} key - The form key the page was built with. Empty when it is missing.
 * @returns {"set" | "missing"} The value to write in the page.
 */
export function formKeyState(key) {
  return key.trim() ? "set" : "missing";
}

/**
 * Says whether the build runs in Cloudflare Workers Builds, which publishes the site.
 * Cloudflare sets `WORKERS_CI=1` there (read in its build configuration docs on 2026-12-24).
 * A build on a developer's computer or in GitHub Actions does not have it.
 * @param {Record<string, string | undefined>} env - The environment of the build.
 * @returns {boolean} True for a build that will be published.
 */
export function isPublishingBuild(env) {
  return Boolean(env.WORKERS_CI);
}

/**
 * Says whether a built contact page has the form key. It reads the page, not the
 * environment, because the page is what visitors receive.
 * @param {string} html - The built page.
 * @returns {boolean} True when the page says it was built with the key.
 */
export function pageHasFormKey(html) {
  return html.includes(`${FORM_KEY_ATTRIBUTE}="set"`);
}

/**
 * Says what the build received, so a failed build shows whether the setting is missing
 * in Cloudflare or was lost on the way to the page. Names only, never a value.
 * @param {Record<string, string | undefined>} env - The environment of the build.
 * @returns {string} One sentence for the error message.
 */
export function describeBuildEnvironment(env) {
  const value = env[FORM_KEY_NAME];
  if (value === undefined) {
    const names = Object.keys(env)
      .filter((name) => name.startsWith("PUBLIC_"))
      .sort();
    const seen = names.length > 0 ? names.join(", ") : "none";
    return `The build did not receive ${FORM_KEY_NAME} (PUBLIC_ variables it received: ${seen}).`;
  }
  if (!value.trim())
    return `The build received ${FORM_KEY_NAME} with an empty value.`;
  return `The build received ${FORM_KEY_NAME}, but its value did not reach the page.`;
}

/**
 * Stops a build that would publish a contact form that cannot send. Without the key the
 * visitor only finds out after filling in the form.
 * @param {Record<string, string | undefined>} env - The environment of the build.
 * @param {(page: string) => Promise<string>} readPage - Reads a built page by its path inside the static files.
 * @returns {Promise<void>}
 * @throws {Error} When the build will be published and a contact page has no key.
 */
export async function assertFormKey(env, readPage) {
  if (!isPublishingBuild(env)) return;
  for (const page of CONTACT_PAGES) {
    let html = "";
    try {
      html = await readPage(page);
    } catch {
      throw new Error(
        `The build check could not read ${page}, so it cannot tell whether the ` +
          "contact form has its key. If the page moved, update CONTACT_PAGES in " +
          "src/config/buildChecks.js.",
      );
    }
    if (pageHasFormKey(html)) continue;
    throw new Error(
      `${describeBuildEnvironment(env)} ` +
        `${FORM_KEY_NAME} is missing in ${page}, so the contact form could not send ` +
        "messages. Set it in Cloudflare (Workers & Pages, the Worker, Settings, " +
        "Builds, Variables and secrets) and run the build again. Production and " +
        "Previews Base each have their own list: set it in the one this build used.",
    );
  }
}

/**
 * An Astro integration that runs the checks when a build ends. Other commands (dev,
 * check, tests) are left alone.
 * @param {Record<string, string | undefined>} env - The environment of the build.
 * @param {(file: URL) => Promise<string>} readFile - Reads a text file.
 * @returns {import("astro").AstroIntegration} The integration.
 */
export function buildChecks(env, readFile) {
  return {
    name: "build-checks",
    hooks: {
      // `dir` is the folder of static files; a failure here stops the build before deploy.
      "astro:build:done": ({ dir }) =>
        assertFormKey(env, (page) => readFile(new URL(page, dir))),
    },
  };
}
