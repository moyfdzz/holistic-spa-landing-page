/**
 * Checks made when the site is built for publishing, so a missing setting stops the build
 * instead of reaching visitors.
 * @module config/buildChecks
 */

/** Name of the variable that holds the public access key of the contact form. */
export const FORM_KEY_NAME = "PUBLIC_WEB3FORMS_ACCESS_KEY";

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
 * Stops a build that would publish a contact form that cannot send. Without the key the
 * visitor only finds out after filling in the form.
 * @param {Record<string, string | undefined>} env - The environment of the build.
 * @returns {void}
 * @throws {Error} When the build will be published and the key is missing.
 */
export function assertFormKey(env) {
  if (!isPublishingBuild(env)) return;
  if ((env[FORM_KEY_NAME] ?? "").trim()) return;
  throw new Error(
    `${FORM_KEY_NAME} is missing, so the contact form could not send messages. ` +
      "Set it in Cloudflare (Workers & Pages, the Worker, Settings, Build, " +
      "Variables and secrets) and run the build again.",
  );
}

/**
 * An Astro integration that runs the checks when a build starts. Other commands (dev,
 * check, tests) are left alone.
 * @param {Record<string, string | undefined>} env - The environment of the build.
 * @returns {import("astro").AstroIntegration} The integration.
 */
export function buildChecks(env) {
  return {
    name: "build-checks",
    hooks: {
      // Cloudflare gives its build variables to the build as environment variables.
      "astro:build:start": () => assertFormKey(env),
    },
  };
}
