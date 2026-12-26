// @ts-check
import { readFile } from "node:fs/promises";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import cloudflare from "@astrojs/cloudflare";
import icon from "astro-icon";
import sitemap from "@astrojs/sitemap";
import { buildChecks } from "./src/config/buildChecks.js";
import { site } from "./src/config/site.js";
import { serializeSitemapItem } from "./src/utils/sitemap.js";

// Static output by default; the Cloudflare adapter leaves room for API routes later.
export default defineConfig({
  // Production address, used for canonical links, the sitemap and sharing.
  site: site.url,
  // One file per page (contact.html): Cloudflare serves it at /contact, while the home pages
  // (index.html) keep the trailing slash, as in the canonical links and the sitemap.
  build: { format: "preserve" },
  // Keep whitespace between inline elements, exactly as in the original pages.
  compressHTML: false,
  // Keep links to the old static URLs working (Google results, shared links).
  redirects: {
    "/index.html": { status: 301, destination: "/" },
    "/contact.html": { status: 301, destination: "/contact" },
  },
  // Spanish at /, English at /en/.
  i18n: {
    locales: ["es", "en"],
    defaultLocale: "es",
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    // Stops a build in Cloudflare that would publish a contact form without its key.
    buildChecks(process.env, (file) => readFile(file, "utf8")),
    react(),
    icon(),
    sitemap({
      // The admin area is private: it must not be listed for search engines.
      filter: (page) => !new URL(page).pathname.startsWith("/admin"),
      // Same addresses and language alternates as the head of each page.
      serialize: serializeSitemapItem,
    }),
  ],
  // No sessions are needed yet; this avoids provisioning a KV namespace.
  session: false,
  // Images are processed at build time, so no paid Images binding is needed.
  // Vitest runs the unit tests in jsdom, where the adapter's workerd runtime cannot start.
  adapter: process.env.VITEST
    ? undefined
    : cloudflare({ imageService: "compile" }),
});
