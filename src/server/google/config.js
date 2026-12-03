/**
 * Reads the Google settings of the Worker. They are optional: without them the import is left
 * out, so the site can be deployed before the secrets exist.
 * @module server/google/config
 */
import { SafeError } from "../errors.js";
import { parseServiceAccount } from "./auth.js";

/** A Search Console property: a domain (`sc-domain:example.com`) or a URL prefix ending in `/`. */
const PROPERTY = /^(sc-domain:[a-z0-9.-]+|https?:\/\/\S+\/)$/i;

/**
 * @typedef {{ configured: false, missing: string[] } | { configured: true, account: import("./auth.js").ServiceAccount, siteUrl: string }} SearchConsoleConfig
 */

/**
 * Reads the settings of the Search Console import.
 * @param {Record<string, unknown>} env - The bindings of the Worker.
 * @returns {SearchConsoleConfig} The settings, or the names of what is missing.
 * @throws {Error} When a setting is there but wrong, naming it and never giving its value.
 */
export function readSearchConsoleConfig(env) {
  const json = env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const siteUrl = env.SEARCH_CONSOLE_SITE_URL;
  const missing = [
    ["GOOGLE_SERVICE_ACCOUNT_JSON", json],
    ["SEARCH_CONSOLE_SITE_URL", siteUrl],
  ]
    .filter(([, value]) => typeof value !== "string" || value.trim() === "")
    .map(([name]) => String(name));
  if (missing.length > 0) return { configured: false, missing };
  if (!PROPERTY.test(String(siteUrl).trim())) {
    throw new SafeError(
      "SEARCH_CONSOLE_SITE_URL is not a property: use sc-domain:example.com or a URL that ends in /",
    );
  }
  return {
    configured: true,
    account: parseServiceAccount(String(json)),
    siteUrl: String(siteUrl).trim(),
  };
}

/** A listing id: digits, as Google writes it in `locations/{id}`. */
const LOCATION_ID = /^\d{1,30}$/;

/**
 * @typedef {{ configured: false, missing: string[] } | { configured: true, oauth: import("./auth.js").OAuthClient, locationId: string }} BusinessProfileConfig
 */

/**
 * Reads the settings of the Business Profile import.
 * @param {Record<string, unknown>} env - The bindings of the Worker.
 * @returns {BusinessProfileConfig} The settings, or the names of what is missing.
 * @throws {Error} When a setting is there but wrong, naming it and never giving its value.
 */
export function readBusinessProfileConfig(env) {
  const names = /** @type {const} */ ([
    "GOOGLE_OAUTH_CLIENT_ID",
    "GOOGLE_OAUTH_CLIENT_SECRET",
    "GOOGLE_OAUTH_REFRESH_TOKEN",
    "BUSINESS_PROFILE_LOCATION_ID",
  ]);
  /** @type {Record<string, string>} */
  const values = {};
  const missing = [];
  for (const name of names) {
    const value = env[name];
    if (typeof value !== "string" || value.trim() === "") missing.push(name);
    else values[name] = value.trim();
  }
  if (missing.length === names.length) return { configured: false, missing };
  // Some but not all: a mistake of the setup, so the run fails and Cloudflare shows it.
  if (missing.length > 0)
    throw new SafeError(
      `The Business Profile import is half set up: missing ${missing.join(", ")}`,
    );
  // Accept the id alone or as Google writes the resource, `locations/123`.
  const locationId = values.BUSINESS_PROFILE_LOCATION_ID.replace(
    /^locations\//,
    "",
  );
  if (!LOCATION_ID.test(locationId)) {
    throw new SafeError(
      "BUSINESS_PROFILE_LOCATION_ID is not a listing id: use the digits of locations/{id}",
    );
  }
  return {
    configured: true,
    oauth: {
      clientId: values.GOOGLE_OAUTH_CLIENT_ID,
      clientSecret: values.GOOGLE_OAUTH_CLIENT_SECRET,
      refreshToken: values.GOOGLE_OAUTH_REFRESH_TOKEN,
    },
    locationId,
  };
}
