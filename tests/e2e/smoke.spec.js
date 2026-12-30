import { expect, test } from "@playwright/test";

test.describe("brand", () => {
  test("uses the new name, favicon and web manifest", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Masajes Relax Monterrey/);
    await expect(page.locator("header .logo")).toContainText(
      "Masajes Relax Monterrey",
    );
    await expect(
      page.locator('link[rel="icon"][href="/favicon.svg"]'),
    ).toHaveCount(1);
    const response = await request.get("/site.webmanifest");
    expect(response.ok()).toBe(true);
    const manifest = await response.json();
    expect(manifest.name).toBe("Masajes Relax Monterrey");
    expect(manifest.theme_color).toBe("#475d42");
  });
});

test.describe("about section", () => {
  test("shows Desde 2017 and a years count that is not hard-coded", async ({
    page,
  }) => {
    await page.goto("/");
    const about = page.locator("#about");
    await expect(about).toContainText("Desde 2017");
    const years = new Date().getFullYear() - 2017;
    await expect(about.locator("[data-years-since]")).toHaveText(String(years));
    const services = await page.locator("#services .service-card").count();
    await expect(about.locator(".stat__value").nth(1)).toHaveText(
      String(services),
    );
  });
});

test.describe("search engines and sharing", () => {
  test("each page has its own title, description, canonical and share tags", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Masajes a domicilio en Monterrey/);
    const description = await page
      .locator('meta[name="description"]')
      .getAttribute("content");
    expect(description?.length).toBeGreaterThan(70);
    expect(description?.length).toBeLessThanOrEqual(155);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /^https:\/\/.+\/$/,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /og-image\.jpg$/,
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );

    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
      "content",
      /Camilla de masaje/,
    );

    await page.goto("/contact");
    await expect(page).toHaveTitle(
      "Agenda tu masaje a domicilio en Monterrey | Masajes Relax",
    );

    await page.goto("/en/contact");
    await expect(page).toHaveTitle(
      "Book an at-home massage in Monterrey | Masajes Relax",
    );
    await expect(
      page.locator('meta[name="twitter:image:alt"]'),
    ).toHaveAttribute("content", /massage table/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/en\/contact$/,
    );
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
      "content",
      "en_US",
    );
  });

  test("the home page describes the local business for Google", async ({
    page,
  }) => {
    await page.goto("/");
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const business = blocks
      .map((text) => JSON.parse(text))
      .find((data) => data["@type"] === "HealthAndBeautyBusiness");
    expect(business.name).toBe("Masajes Relax Monterrey");
    expect(business.areaServed.length).toBeGreaterThanOrEqual(7);
    expect(business.hasOfferCatalog.itemListElement).toHaveLength(10);
    await expect(
      page.locator('meta[name="google-site-verification"]'),
    ).toHaveAttribute("content", /.{20,}/);
    expect(business.sameAs).toHaveLength(2);
  });

  test("robots.txt points to a sitemap that lists both languages", async ({
    request,
  }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Sitemap:");
    expect(robots).toContain("sitemap-index.xml");
    expect(robots).toContain("User-agent: GPTBot\nDisallow: /");
    expect(robots).not.toContain("User-agent: OAI-SearchBot");
    const index = await (await request.get("/sitemap-index.xml")).text();
    expect(index).toContain("sitemap-0.xml");
    const pages = await (await request.get("/sitemap-0.xml")).text();
    expect(pages).toMatch(/\/en\/<\/loc>/);
    expect(pages).toMatch(/\/en\/contact</);
    expect(pages).not.toMatch(/contact\/</);
  });

  test("the sitemap gives each page the same languages as its head", async ({
    page,
    request,
  }) => {
    const xml = await (await request.get("/sitemap-0.xml")).text();
    const entries = [...xml.matchAll(/<url>(.*?)<\/url>/g)].map(([, body]) => ({
      loc: /<loc>(.*?)<\/loc>/.exec(body)?.[1] ?? "",
      alternates: [...body.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(
        ([, lang, href]) => `${lang} ${href}`,
      ),
    }));
    const paths = entries.map((e) => new URL(e.loc).pathname);
    expect(
      paths.filter((path) => !/\/servic(ios|es)\//.test(path)).sort(),
    ).toEqual([
      "/",
      "/aviso-de-privacidad",
      "/contact",
      "/en/",
      "/en/contact",
      "/en/privacy-notice",
    ]);
    // One page per service in each language.
    expect(paths.filter((path) => path.startsWith("/servicios/"))).toHaveLength(
      10,
    );
    expect(
      paths.filter((path) => path.startsWith("/en/services/")),
    ).toHaveLength(10);
    for (const { loc, alternates } of entries) {
      await page.goto(new URL(loc).pathname);
      const head = await page
        .locator('link[rel="alternate"][hreflang]')
        .evaluateAll((links) =>
          links.map(
            (a) => `${a.getAttribute("hreflang")} ${a.getAttribute("href")}`,
          ),
        );
      expect(head).toHaveLength(3);
      expect(alternates.sort()).toEqual(head.sort());
    }
  });

  test("addresses with the wrong trailing slash move for good", async ({
    request,
  }) => {
    for (const [from, to] of [
      ["/en", "/en/"],
      ["/contact/", "/contact"],
      ["/en/contact/", "/en/contact"],
      ["/aviso-de-privacidad/", "/aviso-de-privacidad"],
      ["/en/privacy-notice/", "/en/privacy-notice"],
      ["/servicios/relajante/", "/servicios/relajante"],
      ["/en/services/relaxing/", "/en/services/relaxing"],
      ["/contact/?service=shiatsu", "/contact?service=shiatsu"],
    ]) {
      const response = await request.get(from, { maxRedirects: 0 });
      expect(response.status(), from).toBe(301);
      expect(response.headers().location, from).toBe(to);
      expect((await request.get(to, { maxRedirects: 0 })).status(), to).toBe(
        200,
      );
    }
  });
});

test.describe("page not found", () => {
  const cases = [
    {
      lang: "es",
      path: "/no-existe",
      heading: "No encontramos esta página",
      links: ["/", "/#services", "/contact"],
      other: { name: "EN English", url: /\/en\/$/ },
    },
    {
      lang: "en",
      path: "/en/no/such/page",
      heading: "We can't find this page",
      links: ["/en/", "/en/#services", "/en/contact"],
      other: { name: "ES Español", url: /:\d+\/$/ },
    },
  ];

  for (const { lang, path, heading, links, other } of cases) {
    test(`answers 404 with its own page (${lang})`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      const headers = response?.headers() ?? {};
      expect(headers["content-security-policy"]).toContain("default-src");
      expect(headers["x-content-type-options"]).toBe("nosniff");
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("h1")).toHaveText(heading);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex",
      );
      await expect(
        page.locator(
          'link[rel="canonical"], link[rel="alternate"][hreflang], meta[property="og:url"]',
        ),
      ).toHaveCount(0);
      // Without it the tracker sends nothing.
      await expect(page.locator('meta[name="analytics-host"]')).toHaveCount(0);
      const hrefs = await page
        .locator(".not-found a")
        .evaluateAll((all) => all.map((a) => a.getAttribute("href")));
      expect(hrefs).toEqual(links);

      await page
        .getByRole("link", { name: other.name, exact: true })
        .first()
        .click();
      await expect(page).toHaveURL(other.url);
    });
  }
});

test.describe("security.txt", () => {
  test("lists a contact address and the canonical address", async ({
    request,
  }) => {
    const response = await request.get("/.well-known/security.txt");
    expect(response.status()).toBe(200);
    const text = await response.text();
    expect(text).toContain("Contact: mailto:contact@masajesrelaxmty.com");
    expect(text).toMatch(/^Expires: \d{4}-\d{2}-\d{2}T/m);
    expect(text).toContain(
      "Canonical: https://www.masajesrelaxmty.com/.well-known/security.txt",
    );
  });
});

test.describe("languages", () => {
  test("Spanish is the default and English lives at /en/", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await page.goto("/en/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toHaveText("At-home massage in Monterrey");
    await expect(page).toHaveTitle(/Masajes Relax Monterrey/);
  });

  test("language switch changes the page language (REL-14)", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("link", { name: "EN English", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    const current = page.locator(".lang [aria-current='true']");
    await expect(current).toHaveAccessibleName("EN English");
    await page
      .getByRole("link", { name: "ES Español", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
  });

  test("switching keeps the visitor on the equivalent page and section", async ({
    page,
  }) => {
    await page.goto("/contact");
    await page
      .getByRole("link", { name: "EN English", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/en\/contact$/);
    await expect(page.locator("h1")).toContainText("Contact Us Today");

    await page.goto("/#services");
    await page
      .getByRole("link", { name: "EN English", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/en\/#services$/);
  });

  test("pages link to each other with hreflang", async ({ page }) => {
    await page.goto("/contact");
    for (const code of ["es", "en", "x-default"]) {
      await expect(
        page.locator(`link[rel="alternate"][hreflang="${code}"]`),
      ).toHaveCount(1);
    }
    await expect(
      page.locator('link[rel="alternate"][hreflang="en"]'),
    ).toHaveAttribute("href", /\/en\/contact$/);
  });

  test("English pages keep their links inside English", async ({ page }) => {
    await page.goto("/en/");
    const hrefs = await page
      .locator("header nav a, footer nav a:not([target])")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    for (const href of hrefs) expect(href).toMatch(/^\/en\//);
  });
});

test.describe("privacy notice", () => {
  test("is reachable from the footer and the form, in both languages", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .locator("footer")
      .getByRole("link", { name: "Aviso de Privacidad" })
      .click();
    await expect(page).toHaveURL(/\/aviso-de-privacidad$/);
    await expect(page.locator("h1")).toHaveText("Aviso de Privacidad");
    await expect(
      page.getByRole("heading", { name: /Responsable del tratamiento/ }),
    ).toBeVisible();

    // From the form the notice opens in a new tab, so what was typed is not lost.
    await page.goto("/contact");
    await expect(
      page.locator("form").getByRole("link", { name: "Aviso de Privacidad" }),
    ).toHaveAttribute("href", "/aviso-de-privacidad");

    await page.goto("/en/contact");
    const [notice] = await Promise.all([
      page.waitForEvent("popup"),
      page
        .locator("form")
        .getByRole("link", { name: "Privacy Notice" })
        .click(),
    ]);
    await expect(notice).toHaveURL(/\/en\/privacy-notice$/);
    await expect(notice.locator("h1")).toHaveText("Privacy Notice");
  });

  test("the language switch goes to the same notice in the other language", async ({
    page,
  }) => {
    await page.goto("/aviso-de-privacidad");
    await page
      .getByRole("link", { name: "EN English", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/en\/privacy-notice$/);
    await page
      .getByRole("link", { name: "ES Español", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/aviso-de-privacidad$/);
  });
});

test.describe("floating WhatsApp button", () => {
  test("opens WhatsApp with a message in the current language", async ({
    page,
  }) => {
    await page.goto("/");
    const button = page.getByRole("link", { name: "Escríbenos por WhatsApp" });
    const href = (await button.getAttribute("href")) ?? "";
    expect(href).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(decodeURIComponent(href)).toContain("información sobre sus masajes");

    await page.goto("/en/contact");
    const english = page.getByRole("link", {
      name: "Chat with us on WhatsApp",
    });
    expect(
      decodeURIComponent((await english.getAttribute("href")) ?? ""),
    ).toContain("information about your massages");
  });

  test("is big enough to tap and hides near the footer", async ({ page }) => {
    await page.goto("/");
    const button = page.locator("[data-whatsapp-button]");
    await expect(button).toBeVisible();
    const box = await button.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await page.locator("footer").scrollIntoViewIfNeeded();
    await expect(button).toBeHidden();
  });

  test("hides while a form field is focused on a phone", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "only phones hide it for the keyboard");
    await page.goto("/contact");
    const button = page.locator("[data-whatsapp-button]");
    await page.locator("#name").focus();
    await expect(button).toBeHidden();
    await page.locator("#name").blur();
    await expect(button).toBeVisible();
  });
});

test.describe("page structure for screen readers and search engines", () => {
  test("the home page has each section heading only once", async ({ page }) => {
    await page.goto("/");
    const headings = await page.locator("main h2, main h3").allTextContents();
    const names = headings.map((text) => text.replace(/\s+/g, " ").trim());
    expect(names.filter((n) => n === "Nuestros Servicios")).toHaveLength(1);
    expect(new Set(names).size).toBe(names.length);
  });

  test("structured data is written without any < character", async ({
    page,
  }) => {
    await page.goto("/");
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    for (const block of blocks) {
      expect(block).not.toContain("<");
      expect(() => JSON.parse(block)).not.toThrow();
    }
  });
});

test.describe("services catalog", () => {
  test("every service shows a description, duration and a quote button", async ({
    page,
  }) => {
    await page.goto("/");
    const cards = page.locator("#services .service-card");
    await expect(cards).toHaveCount(10);
    for (const card of await cards.all()) {
      await expect(card.locator(".service-card__text")).not.toBeEmpty();
      await expect(card.locator(".service-card__duration")).toContainText(
        "min",
      );
      const name =
        (await card.locator(".service-card__name").textContent()) ?? "";
      const expected = /craneofacial|reflexolog/i.test(name)
        ? ["15 min", "30 min"]
        : /facial/i.test(name)
          ? ["60 min"]
          : ["60 min", "90 min", "120 min"];
      await expect(card.locator(".service-card__times li")).toHaveText(
        expected,
      );
      await expect(card.locator("img")).toHaveAttribute("alt", /.{10,}/);
    }
    const quote = cards.first().locator("[data-quote]");
    await expect(quote).toHaveText(/Solicitar cotización/);
    const href = (await quote.getAttribute("href")) ?? "";
    expect(href).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(decodeURIComponent(href)).toContain("Masaje relajante");
  });

  test("every photo has its own description", async ({ page }) => {
    await page.goto("/");
    const alts = await page
      .locator("#services .service-card img")
      .evaluateAll((imgs) => imgs.map((img) => img.getAttribute("alt")));
    expect(new Set(alts).size).toBe(alts.length);
  });

  test("the English page has English texts and a translated message", async ({
    page,
  }) => {
    await page.goto("/en/");
    const first = page.locator("#services .service-card").first();
    await expect(first.locator("[data-quote]")).toHaveText(/Ask for a quote/);
    const href =
      (await first.locator("[data-quote]").getAttribute("href")) ?? "";
    expect(decodeURIComponent(href)).toContain("Relaxing massage");
    await expect(first.locator("[data-contact-link]")).toHaveAttribute(
      "href",
      "/en/contact?service=relajante",
    );
  });

  test("the contact link preselects the service in the form", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .locator("#services .service-card")
      .nth(3)
      .locator("[data-contact-link]")
      .click();
    await expect(page).toHaveURL(/\/contact\?service=shiatsu$/);
    await expect(page.locator("#service")).toHaveValue("shiatsu");
  });

  test("cards can be scrolled sideways on a phone, without moving the page", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "the carousel only exists on phones");
    await page.goto("/");
    const scroller = page.locator(".services__scroller");
    await scroller.scrollIntoViewIfNeeded();
    const overflows = await scroller.evaluate(
      (el) => el.scrollWidth > el.clientWidth,
    );
    expect(overflows).toBe(true);
    await expect(page.locator(".services__hint")).toBeVisible();
  });
});

test.describe("social links", () => {
  test("point to the new profiles and open safely in a new tab", async ({
    page,
  }) => {
    await page.goto("/");
    const footer = page.locator("footer");
    for (const [name, url] of [
      ["Instagram", "https://www.instagram.com/masajesrelax.mty/"],
      ["Facebook", "https://www.facebook.com/masajesrelax.mty"],
    ]) {
      const link = footer.getByRole("link", {
        name: `${name} de Masajes Relax Monterrey`,
      });
      await expect(link).toHaveAttribute("href", url);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /noopener/);
    }
  });
});

test.describe("icons", () => {
  test("are inline SVG with no icon font, CDN or Flaticon credit", async ({
    page,
  }) => {
    const external = [];
    page.on("request", (request) => {
      if (!request.url().startsWith("http://localhost")) {
        external.push(request.url());
      }
    });
    await page.goto("/");
    await expect(page.locator("footer")).not.toContainText("Flaticon");
    await expect(page.locator("i[class*='fa-']")).toHaveCount(0);
    expect(await page.locator("header svg").count()).toBeGreaterThan(0);
    expect(external.filter((url) => url.includes("font-awesome"))).toEqual([]);
  });

  test("icon-only buttons have accessible names", async ({ page }) => {
    await page.goto("/");
    for (const button of await page.locator("button").all()) {
      const name = await button.evaluate(
        (el) => el.getAttribute("aria-label") || el.textContent?.trim() || "",
      );
      expect(name).not.toBe("");
    }
  });
});

test.describe("home page", () => {
  test("loads with the main sections and a single h1", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("header")).toBeVisible();
    for (const id of ["#home", "#about", "#services", "#FAQ"]) {
      await expect(page.locator(id)).toBeAttached();
    }
    await expect(page.locator("h1")).toHaveCount(1);
  });

  const heroCases = [
    {
      lang: "es",
      path: "/",
      heading: "Masajes a domicilio en Monterrey",
      button: "Reservar por WhatsApp",
      hours: "Todos los días, de 8:00 a 22:00",
      extra: "cargo extra",
    },
    {
      lang: "en",
      path: "/en/",
      heading: "At-home massage in Monterrey",
      button: "Book on WhatsApp",
      hours: "Every day, 8:00 am to 10:00 pm",
      extra: "extra charge",
    },
  ];

  for (const { lang, path, heading, button, hours, extra } of heroCases) {
    test(`says where, when and how to book at the top (${lang}, REL-79)`, async ({
      page,
    }) => {
      await page.goto(path);
      const hero = page.locator(".hero");
      await expect(hero.locator("h1")).toHaveText(heading);
      const whatsapp = hero.getByRole("link", { name: button });
      await expect(whatsapp).toBeVisible();
      await expect(whatsapp).toHaveAttribute("href", /^https:\/\/wa\.me\/52/);

      const facts = hero.locator(".hero__facts");
      await expect(facts).toBeVisible();
      await expect(facts).toContainText(hours);
      for (const town of ["San Pedro Garza García", "Santiago", "Apodaca"]) {
        await expect(facts).toContainText(town);
      }
      await expect(facts).toContainText(extra);
      // No amounts on the site, and no municipality that is not covered.
      await expect(facts).not.toContainText(/\$|MXN|Escobedo/);

      const blocks = await page
        .locator('script[type="application/ld+json"]')
        .allTextContents();
      const business = blocks
        .map((text) => JSON.parse(text))
        .find((item) => item["@type"] === "HealthAndBeautyBusiness");
      const towns = business.areaServed.map(
        (/** @type {{ name: string }} */ area) => area.name,
      );
      expect(towns).toContain("Santiago");
      expect(towns).not.toContain("General Escobedo");
    });
  }

  test("the phone in the footer starts a call", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.locator("footer").getByRole("link", { name: "+52 81 8017 1904" }),
    ).toHaveAttribute("href", "tel:+528180171904");
  });

  test("navigation link scrolls to its section", async ({ page, isMobile }) => {
    test.skip(isMobile, "the navigation is inside the mobile menu on phones");
    await page.goto("/");
    await page
      .locator("header")
      .getByRole("link", { name: "Servicios" })
      .click();
    await expect(page).toHaveURL(/#services$/);
    await expect(page.locator("#services")).toBeInViewport();
  });

  test("mobile menu opens, can be used with the keyboard and closes", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "the menu button only exists on phones");
    await page.goto("/");
    const toggle = page.locator("[data-nav-toggle]");
    const menu = page.getByRole("navigation", { name: "Principal" });
    await expect(menu).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link", { name: "Contacto" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeFocused();
  });

  test("mobile menu link navigates and closes the menu", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "the menu button only exists on phones");
    await page.goto("/");
    await page.locator("[data-nav-toggle]").click();
    await page
      .getByRole("navigation", { name: "Principal" })
      .getByRole("link", { name: "Preguntas" })
      .click();
    await expect(page).toHaveURL(/#FAQ$/);
    await expect(
      page.getByRole("navigation", { name: "Principal" }),
    ).toBeHidden();
  });

  test("FAQ answer opens and closes with the keyboard", async ({ page }) => {
    await page.goto("/");
    const item = page.locator("#faq-types");
    const question = item.locator("summary");
    await question.scrollIntoViewIfNeeded();
    await expect(item).not.toHaveAttribute("open", "");

    await question.focus();
    await page.keyboard.press("Enter");
    await expect(item).toHaveAttribute("open", "");
    await expect(item.locator(".answer__text")).toBeVisible();

    await page.keyboard.press("Space");
    await expect(item).not.toHaveAttribute("open", "");
  });

  test("only one FAQ answer is open at a time", async ({ page }) => {
    await page.goto("/");
    await page.locator("#faq-types summary").click();
    await page.locator("#faq-booking summary").click();
    await expect(page.locator("#faq-types")).not.toHaveAttribute("open", "");
    await expect(page.locator("#faq-booking")).toHaveAttribute("open", "");
  });

  test("FAQ has structured data in the current language and no old handlers", async ({
    page,
  }) => {
    await page.goto("/en/");
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const data = blocks
      .map((text) => JSON.parse(text))
      .find((item) => item["@type"] === "FAQPage");
    expect(data["@type"]).toBe("FAQPage");
    expect(data.mainEntity[0].name).toMatch(/massage/i);
    expect(
      await page.locator("[onclick], a[href^='javascript:']").count(),
    ).toBe(0);
  });
});

test.describe("professional massage only", () => {
  const cases = [
    {
      lang: "es",
      home: "/",
      contact: "/contact",
      line: "Servicios profesionales y terapéuticos únicamente.",
      question: "¿Ofrecen masajes eróticos o servicios sexuales?",
    },
    {
      lang: "en",
      home: "/en/",
      contact: "/en/contact",
      line: "Professional, therapeutic services only.",
      question: "Do you offer erotic or sexual services?",
    },
  ];

  for (const { lang, home, contact, line, question } of cases) {
    test(`is said in the footer, under the form and in the FAQ (${lang})`, async ({
      page,
    }) => {
      await page.goto(contact);
      await expect(page.locator("footer").getByText(line)).toBeVisible();
      await expect(
        page.locator(".contact__card").getByText(line),
      ).toBeVisible();

      await page.goto(home);
      await expect(page.locator("footer").getByText(line)).toBeVisible();
      const item = page.locator("#faq-professional");
      await expect(item.locator("summary")).toHaveText(question);
      const blocks = await page
        .locator('script[type="application/ld+json"]')
        .allTextContents();
      const data = blocks
        .map((text) => JSON.parse(text))
        .find((block) => block["@type"] === "FAQPage");
      expect(
        data.mainEntity.map((/** @type {{ name: string }} */ q) => q.name),
      ).toContain(question);
    });
  }
});

test.describe("contact page", () => {
  test("loads with a labelled contact form", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.locator("#contact-form")).toBeVisible();
    await expect(page.getByLabel("Nombre")).toBeVisible();
    await expect(
      page.getByLabel("Correo Electrónico (opcional)"),
    ).toBeVisible();
    await expect(page.getByLabel("Teléfono", { exact: true })).toBeVisible();
    await expect(page.getByLabel(/Cómo prefieres/)).toHaveValue("whatsapp");
    await expect(page.getByLabel("¿Qué tienes en mente?")).toBeVisible();
    await expect(page.getByRole("button", { name: "Enviar" })).toBeVisible();
  });

  test("on phones, WhatsApp and the phone come before the form (REL-79)", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/contact");
    const quick = page.getByRole("group", { name: "Contacto directo" });
    if (!isMobile) {
      // On a wide screen the contact details are next to the form.
      await expect(quick).toBeHidden();
      return;
    }
    const whatsapp = quick.getByRole("link", { name: "Escribir por WhatsApp" });
    const call = quick.getByRole("link", { name: "Llamar" });
    await expect(whatsapp).toHaveAttribute("href", /^https:\/\/wa\.me\/52/);
    await expect(call).toHaveAttribute("href", "tel:+528180171904");
    const quickBox = await quick.boundingBox();
    const formBox = await page.locator("#contact-form").boundingBox();
    expect(quickBox && formBox && quickBox.y < formBox.y).toBe(true);
  });
});

test.describe("contact form", () => {
  test("shows inline errors in the current language instead of alert()", async ({
    page,
  }) => {
    let dialogs = 0;
    page.on("dialog", async (dialog) => {
      dialogs += 1;
      await dialog.dismiss();
    });
    await page.goto("/contact");
    await page.getByRole("button", { name: "Enviar" }).click();
    const nameError = page.locator("#name-error");
    await expect(nameError).toHaveText("Por favor, ingresa tu nombre.");
    await expect(page.locator("#name")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#name")).toHaveAttribute(
      "aria-describedby",
      "name-error",
    );
    await expect(page.locator("#consent-error")).toBeVisible();
    await expect(page.locator("#name")).toBeFocused();
    expect(dialogs).toBe(0);

    await page.goto("/en/contact");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.locator("#name-error")).toHaveText(
      "Please enter your name.",
    );
  });

  test("asks for a phone number only for WhatsApp and calls", async ({
    page,
  }) => {
    await page.goto("/contact");
    await page.getByLabel("Nombre").fill("Ana García");
    await page.getByLabel(/He leído y acepto/).check();
    // WhatsApp is chosen when the page loads: the phone is asked for, the email is not.
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(page.locator("#phone-error")).toBeVisible();
    await expect(page.locator("#email-error")).toHaveCount(0);
    await page
      .getByLabel("Teléfono", { exact: true })
      .fill("+52 1 81 8017 1904");
    await expect(page.locator("#phone-error")).toHaveCount(0);

    // Changing the method moves the requirement and leaves no old error behind.
    await page.getByLabel("Teléfono", { exact: true }).fill("");
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(page.locator("#phone-error")).toBeVisible();
    await page.getByLabel(/Cómo prefieres/).selectOption("email");
    await expect(page.locator("#phone-error")).toHaveCount(0);
    await expect(page.getByLabel("Teléfono (opcional)")).toBeVisible();
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(page.locator("#email-error")).toBeVisible();
    await page
      .getByLabel("Correo Electrónico", { exact: true })
      .fill("ana@gmail.con");
    await expect(page.locator("#email-error")).toHaveCount(0);
    await page
      .getByRole("button", { name: "¿Quisiste decir ana@gmail.com?" })
      .click();
    await expect(page.locator("#email")).toHaveValue("ana@gmail.com");
  });

  test("shows the contact details, hours and social links", async ({
    page,
  }) => {
    await page.goto("/contact");
    const info = page.locator(".info");
    await expect(info).toContainText("Todos los días, de 8:00 a 22:00");
    await expect(info).toContainText(
      "Monterrey, San Pedro Garza García, Guadalupe y Santiago.",
    );
    await expect(info.locator('a[href^="tel:"]')).toBeVisible();
    await expect(info.locator('a[href*="wa.me"]')).toBeVisible();
    await expect(
      info.locator('a[href*="instagram.com/masajesrelax.mty"]'),
    ).toBeVisible();

    await page.goto("/en/contact");
    await expect(page.locator(".info")).toContainText(
      "Every day, 8:00 am to 10:00 pm",
    );
  });

  test("has no access key written in the page", async ({ request }) => {
    const html = await (await request.get("/contact")).text();
    expect(html).not.toMatch(/name="access_key"[^>]*value="[^"]+"/);
  });
});

test.describe("responsive layout", () => {
  for (const path of ["/", "/contact"]) {
    test(`no horizontal scrolling on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("load");
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }
});

test.describe("no sideways scrolling after reading the whole page", () => {
  // The first check above runs right after loading. Phones only showed the white
  // strip on the right after the visitor reached the bottom, so this one scrolls
  // through the page (with animations on) before measuring.
  for (const path of [
    "/",
    "/en/",
    "/contact",
    "/en/contact",
    "/aviso-de-privacidad",
    "/en/privacy-notice",
  ]) {
    test(`${path} cannot be dragged sideways`, async ({ page, isMobile }) => {
      test.skip(!isMobile, "only phones expand the page to fit wide content");
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const startWidth = await page.evaluate(() => window.innerWidth);

      const height = await page.evaluate(
        () => document.documentElement.scrollHeight,
      );
      for (let y = 0; y < height; y += 400) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(40);
      }
      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      );
      await page.waitForTimeout(1500);

      const result = await page.evaluate(() => {
        window.scrollTo(1000, window.scrollY);
        return {
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          scrollX: window.scrollX,
        };
      });
      expect(result.innerWidth).toBe(startWidth);
      expect(result.scrollWidth).toBeLessThanOrEqual(result.innerWidth);
      expect(result.scrollX).toBe(0);
    });
  }
});

test.describe("motion and scripts", () => {
  test("content is visible without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "¿Por qué elegirnos?" }),
    ).toBeVisible();
    await context.close();
  });

  test("content is visible straight away with reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "¿Por qué elegirnos?" }))
      .toBeInViewport({
        ratio: 0,
      })
      .catch(() => {});
    const opacity = await page
      .locator("#about [data-reveal]")
      .first()
      .evaluate((el) => getComputedStyle(el).opacity);
    expect(opacity).toBe("1");
  });
});

// To be completed in their feature tickets.

test.describe("service pages", () => {
  test("a home card leads to the page of its service", async ({ page }) => {
    await page.goto("/");
    await page
      .locator(".service-card__name a", { hasText: "Masaje prenatal" })
      .click();
    await expect(page).toHaveURL(/\/servicios\/prenatal$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Masaje prenatal" }),
    ).toBeVisible();
  });

  test("the language link switches to the same service in English", async ({
    page,
  }) => {
    await page.goto("/servicios/descontracturante");
    await page.locator('[data-lang-link="en"]').first().click();
    await expect(page).toHaveURL(/\/en\/services\/deep-tissue$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { level: 1, name: "Deep-tissue massage" }),
    ).toBeVisible();
  });

  test("each page asks for the service on WhatsApp and in the form", async ({
    page,
  }) => {
    await page.goto("/en/services/relaxing");
    const quote = page.locator('[data-service-page] a[href^="https://wa.me/"]');
    await expect(quote).toHaveAttribute("href", /Relaxing%20massage/);
    await expect(
      page.locator("[data-service-page] [data-contact-link]"),
    ).toHaveAttribute("href", "/en/contact?service=relajante");
  });
});

test.describe("who attends", () => {
  for (const path of [
    "/",
    "/en/",
    "/servicios/relajante",
    "/en/services/deep-tissue",
  ]) {
    test(`${path} names the therapist`, async ({ page }) => {
      await page.goto(path);
      const who = page.locator("[data-who-attends]");
      await expect(who).toBeVisible();
      await expect(who).toContainText("Rocío Zárate");
      await expect(who).toContainText("2017");
    });
  }

  test("the home page names her for Google and in the safety answer", async ({
    page,
  }) => {
    await page.goto("/");
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const business = blocks
      .map((text) => JSON.parse(text))
      .find((data) => data["@type"] === "HealthAndBeautyBusiness");
    expect(business.employee).toEqual({
      "@type": "Person",
      name: "Rocío Zárate",
    });
    expect(business.founder).toEqual({
      "@type": "Person",
      name: "Rocío Zárate",
    });
    await expect(page.locator("#FAQ")).toContainText(
      "Siempre te atiende la misma persona: Rocío Zárate",
    );
  });
});

test.describe("services carousel", () => {
  test("on a phone the buttons move the row one card at a time", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "the buttons exist on phones only");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const row = page.locator("#services [data-carousel-track]");
    const prev = page.locator("#services [data-carousel-prev]");
    const next = page.locator("#services [data-carousel-next]");
    await row.scrollIntoViewIfNeeded();
    await expect(prev).toHaveAttribute("aria-disabled", "true");
    await next.click();
    await expect
      .poll(() => row.evaluate((el) => el.scrollLeft))
      .toBeGreaterThan(0);
    await expect(prev).toHaveAttribute("aria-disabled", "false");
    await prev.click();
    await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBe(0);
  });

  test("on a desktop all the services show in a grid, without buttons", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the grid is for wide screens");
    await page.goto("/");
    await expect(page.locator("#services [data-carousel-next]")).toBeHidden();
    await expect(page.locator(".services__item")).toHaveCount(10);
  });
});

test.describe("reviews carousel", () => {
  test("the buttons move the row and wrap around at both ends", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const row = page.locator("#testimonials [data-carousel-track]");
    const prev = page.locator("#testimonials [data-carousel-prev]");
    const next = page.locator("#testimonials [data-carousel-next]");
    await row.scrollIntoViewIfNeeded();
    const left = () => row.evaluate((el) => el.scrollLeft);
    const end = await row.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(end).toBeGreaterThan(0);
    await expect(next).toHaveAttribute("aria-disabled", "false");

    await prev.click();
    await expect.poll(left).toBeGreaterThanOrEqual(end - 1);
    await next.click();
    await expect.poll(left).toBe(0);
    await next.click();
    await expect.poll(left).toBeGreaterThan(0);
  });

  test("a long review opens with Read more and a short one has no button", async ({
    page,
  }) => {
    await page.goto("/en/");
    const section = page.locator("#testimonials");
    await section.scrollIntoViewIfNeeded();
    const first = section.getByRole("button", { name: "Read more" }).first();
    await expect(first).toBeVisible();
    // Pin the button by the text it controls: its name changes to "Read less" once clicked.
    const textId = await first.getAttribute("aria-controls");
    const toggle = section.locator(`[aria-controls="${textId}"]`);
    const text = page.locator(`#${textId}`);
    const clamped = await text.evaluate((el) => el.clientHeight);
    const cards = section.locator(".review");
    const before = await cards.evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().height),
    );
    await toggle.click();
    const after = await cards.evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().height),
    );
    // Only the opened card grows; the others keep their height.
    expect(after.filter((h, i) => h > before[i] + 1)).toHaveLength(1);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toHaveText("Read less");
    await expect
      .poll(() => text.evaluate((el) => el.clientHeight))
      .toBeGreaterThan(clamped);
    await expect(
      section.locator(".review--short [data-read-more-toggle]").first(),
    ).toBeHidden();
  });
});
