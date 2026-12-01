import { describe, expect, it } from "vitest";
import { getLocalizedPath } from "../i18n/utils.js";
import { serviceRoutePath, serviceRoutes } from "./service-routes.js";
import { servicePagePath, servicePages, services } from "./services.js";

describe("service routes", () => {
  it("has one route per service, with the service's slug as the Spanish address", () => {
    expect(serviceRoutes.map((route) => route.id).sort()).toEqual(
      services.map((service) => service.id).sort(),
    );
    for (const service of services) {
      const route = serviceRoutes.find((item) => item.id === service.id);
      expect(route?.es, service.id).toBe(service.slug);
    }
  });

  it("uses unique addresses made of lowercase words", () => {
    for (const lang of /** @type {const} */ (["es", "en"])) {
      const slugs = serviceRoutes.map((route) => route[lang]);
      expect(new Set(slugs).size).toBe(slugs.length);
      for (const slug of slugs) expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });

  it("builds the path of each language", () => {
    const relaxing = serviceRoutes[0];
    expect(serviceRoutePath(relaxing, "es")).toBe("/servicios/relajante");
    expect(serviceRoutePath(relaxing, "en")).toBe("/services/relaxing");
  });
});

describe("service page addresses", () => {
  const relaxing = services[0];

  it("gives the page of a service in each language", () => {
    expect(servicePagePath(relaxing, "es")).toBe("/servicios/relajante");
    expect(servicePagePath(relaxing, "en")).toBe("/en/services/relaxing");
  });

  it("lets the language links switch between the two pages", () => {
    expect(getLocalizedPath("/servicios/relajante", "en")).toBe(
      "/en/services/relaxing",
    );
    expect(getLocalizedPath("/en/services/relaxing", "es")).toBe(
      "/servicios/relajante",
    );
  });

  it("lists one page per service for each language", () => {
    const spanish = servicePages("es");
    expect(spanish).toHaveLength(services.length);
    expect(spanish[0]).toEqual({
      params: { slug: "relajante" },
      props: { service: relaxing },
    });
    expect(servicePages("en")[1].params.slug).toBe("deep-tissue");
  });
});
