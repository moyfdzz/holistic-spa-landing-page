// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  readBusinessProfileConfig,
  readSearchConsoleConfig,
} from "./config.js";

const pem = "-----BEGIN PRIVATE KEY-----\nQUJD\n-----END PRIVATE KEY-----\n";
const json = JSON.stringify({
  client_email: "reader@example-project.iam.gserviceaccount.com",
  private_key: pem,
});

describe("readSearchConsoleConfig", () => {
  it("says it is not configured and names what is missing", () => {
    expect(readSearchConsoleConfig({})).toEqual({
      configured: false,
      missing: ["GOOGLE_SERVICE_ACCOUNT_JSON", "SEARCH_CONSOLE_SITE_URL"],
    });
    expect(
      readSearchConsoleConfig({
        SEARCH_CONSOLE_SITE_URL: "sc-domain:example.com",
      }),
    ).toMatchObject({
      configured: false,
      missing: ["GOOGLE_SERVICE_ACCOUNT_JSON"],
    });
  });

  it("counts an empty value as missing", () => {
    expect(
      readSearchConsoleConfig({
        GOOGLE_SERVICE_ACCOUNT_JSON: "  ",
        SEARCH_CONSOLE_SITE_URL: "sc-domain:example.com",
      }),
    ).toMatchObject({
      configured: false,
      missing: ["GOOGLE_SERVICE_ACCOUNT_JSON"],
    });
  });

  it("reads a domain property and a URL property", () => {
    for (const siteUrl of [
      "sc-domain:masajesrelaxmty.com",
      "https://www.masajesrelaxmty.com/",
    ]) {
      const config = readSearchConsoleConfig({
        GOOGLE_SERVICE_ACCOUNT_JSON: json,
        SEARCH_CONSOLE_SITE_URL: siteUrl,
      });
      expect(config).toMatchObject({ configured: true, siteUrl });
    }
  });

  it("refuses a property that is neither, without echoing secrets", () => {
    for (const siteUrl of [
      "masajesrelaxmty.com",
      "https://www.masajesrelaxmty.com",
      "javascript:alert(1)",
    ]) {
      expect(() =>
        readSearchConsoleConfig({
          GOOGLE_SERVICE_ACCOUNT_JSON: json,
          SEARCH_CONSOLE_SITE_URL: siteUrl,
        }),
      ).toThrow("SEARCH_CONSOLE_SITE_URL is not a property");
    }
  });

  it("refuses a key that is wrong without showing it", () => {
    try {
      readSearchConsoleConfig({
        GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({
          client_email: "x@y",
          private_key: "secreto-del-archivo",
        }),
        SEARCH_CONSOLE_SITE_URL: "sc-domain:example.com",
      });
      expect.unreachable();
    } catch (error) {
      expect(String(error)).toContain("private_key");
      expect(String(error)).not.toContain("secreto-del-archivo");
    }
  });
});

describe("readBusinessProfileConfig", () => {
  // Made-up values: nothing real.
  const full = {
    GOOGLE_OAUTH_CLIENT_ID: "cliente.apps.googleusercontent.com",
    GOOGLE_OAUTH_CLIENT_SECRET: "secreto-de-prueba",
    GOOGLE_OAUTH_REFRESH_TOKEN: "token-de-prueba",
    BUSINESS_PROFILE_LOCATION_ID: " 1234567890 ",
  };

  it("says it is not configured when none of the settings is there", () => {
    expect(readBusinessProfileConfig({})).toEqual({
      configured: false,
      missing: [
        "GOOGLE_OAUTH_CLIENT_ID",
        "GOOGLE_OAUTH_CLIENT_SECRET",
        "GOOGLE_OAUTH_REFRESH_TOKEN",
        "BUSINESS_PROFILE_LOCATION_ID",
      ],
    });
  });

  it("fails on a half setup, naming what is missing (an empty value too) and no value", () => {
    const run = () =>
      readBusinessProfileConfig({ ...full, GOOGLE_OAUTH_REFRESH_TOKEN: " " });
    expect(run).toThrow(
      "The Business Profile import is half set up: missing GOOGLE_OAUTH_REFRESH_TOKEN",
    );
    expect(run).not.toThrow("secreto-de-prueba");
  });

  it("reads the settings, with the listing id alone or as locations/{id}", () => {
    const expected = {
      configured: true,
      oauth: {
        clientId: "cliente.apps.googleusercontent.com",
        clientSecret: "secreto-de-prueba",
        refreshToken: "token-de-prueba",
      },
      locationId: "1234567890",
    };
    expect(readBusinessProfileConfig(full)).toEqual(expected);
    expect(
      readBusinessProfileConfig({
        ...full,
        BUSINESS_PROFILE_LOCATION_ID: "locations/1234567890",
      }),
    ).toEqual(expected);
  });

  it("refuses a listing id that is not digits, without showing it", () => {
    for (const id of ["accounts/1/locations/2", "abc", "12/../34"]) {
      expect(() =>
        readBusinessProfileConfig({
          ...full,
          BUSINESS_PROFILE_LOCATION_ID: id,
        }),
      ).toThrow(/^BUSINESS_PROFILE_LOCATION_ID is not a listing id/);
    }
  });
});
