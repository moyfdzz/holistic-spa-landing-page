import { expect, test } from "@playwright/test";

// No test here reaches Web3Forms: each one that presses Send answers the request itself.
const WEB3FORMS = "https://api.web3forms.com/**";
const DANGER = "rgb(179, 64, 42)";

/**
 * Fills the form with valid test values, WhatsApp as the reply method.
 * @param {import("@playwright/test").Page} page - The contact page in Spanish.
 */
async function fillValid(page) {
  await expect(page.getByRole("button", { name: "Enviar" })).toBeEnabled();
  await page.getByLabel("Nombre").fill("Ana Prueba");
  await page.getByLabel("Teléfono", { exact: true }).fill("8112345678");
  await page.getByLabel("¿Qué tienes en mente?").fill("Hola, es una prueba");
  await page.getByLabel(/He leído y acepto/).check();
}

test.describe("contact form: sending", () => {
  test("gives up when Web3Forms does not answer, and keeps what was typed", async ({
    page,
  }) => {
    /** @type {() => void} */
    let release = () => {};
    const held = new Promise((resolve) => {
      release = () => resolve(undefined);
    });
    let requests = 0;
    await page.route(WEB3FORMS, async (route) => {
      requests += 1;
      await held;
      await route.abort();
    });
    await page.clock.install();
    await page.goto("/contact");
    await fillValid(page);
    await page.getByRole("button", { name: "Enviar" }).click();

    const sending = page.getByRole("button", { name: "Enviando…" });
    await expect(sending).toBeDisabled();
    await expect(page.locator("#name")).toHaveAttribute("readonly", "");
    await page.clock.fastForward(14_000);
    await expect(sending).toBeDisabled();

    await page.clock.fastForward(1_500);
    const message = page.locator(".cf__status .cf__message");
    await expect(message).toContainText("No pudimos enviar tu mensaje");
    await expect(
      message.getByRole("link", { name: "Escribir por WhatsApp" }),
    ).toHaveAttribute("href", /wa\.me/);
    await expect(message).toBeFocused();
    await expect(message).toBeInViewport();
    await expect(page.getByRole("button", { name: "Enviar" })).toBeEnabled();
    await expect(page.locator("#name")).toHaveValue("Ana Prueba");
    await expect(page.locator("#phone")).toHaveValue("8112345678");
    await expect(page.locator("#message")).toHaveValue("Hola, es una prueba");
    await expect(page.locator("#consent")).toBeChecked();
    expect(requests).toBeGreaterThan(0);
    release();
  });

  test("shows the error with WhatsApp when the network fails", async ({
    page,
  }) => {
    await page.route(WEB3FORMS, (route) => route.abort());
    await page.goto("/contact");
    await fillValid(page);
    await page.getByRole("button", { name: "Enviar" }).click();
    const message = page.locator(".cf__status .cf__message");
    await expect(message).toContainText("No pudimos enviar tu mensaje");
    await expect(message).toBeFocused();
    await expect(page.locator("#name")).toHaveValue("Ana Prueba");

    // The draft is still there after a reload.
    await page.reload();
    await expect(page.locator("#name")).toHaveValue("Ana Prueba");
  });

  test("confirms, clears the form and forgets the draft when the message is sent", async ({
    page,
  }) => {
    /** @type {Record<string, unknown>} */
    let sent = {};
    await page.route(WEB3FORMS, async (route) => {
      if (route.request().method() === "POST") {
        sent = route.request().postDataJSON();
      }
      await route.fulfill({
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
    });
    await page.goto("/contact");
    await fillValid(page);
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(
      page.getByRole("heading", { name: "¡Mensaje enviado!" }),
    ).toBeVisible();
    expect(sent).toMatchObject({
      name: "Ana Prueba",
      phone: "8112345678",
      contact_method: "whatsapp",
    });

    await page.reload();
    await expect(page.getByRole("button", { name: "Enviar" })).toBeEnabled();
    await expect(page.locator("#name")).toHaveValue("");
    await expect(page.locator("#message")).toHaveValue("");
  });
});

test.describe("contact form: draft", () => {
  test("switching language keeps the typed fields and the chosen service", async ({
    page,
  }) => {
    await page.goto("/contact");
    await expect(page.getByRole("button", { name: "Enviar" })).toBeEnabled();
    await page.getByLabel("Nombre").fill("Ana Prueba");
    await page.getByLabel("¿Qué tienes en mente?").fill("Hola, es una prueba");
    await page.getByLabel(/Cómo prefieres/).selectOption("email");
    await page.getByLabel(/Servicio de interés/).selectOption("shiatsu");
    await page.getByLabel(/Duración de la sesión/).selectOption("90");
    await page.getByLabel(/He leído y acepto/).check();
    await expect(page).toHaveURL(/\/contact\?service=shiatsu$/);

    await page
      .getByRole("link", { name: "EN English", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/en\/contact\?service=shiatsu$/);
    await expect(page.getByRole("button", { name: "Send" })).toBeEnabled();
    await expect(page.getByLabel("Name")).toHaveValue("Ana Prueba");
    await expect(page.getByLabel("What do you have in mind?")).toHaveValue(
      "Hola, es una prueba",
    );
    await expect(page.getByLabel(/How would you like/)).toHaveValue("email");
    await expect(page.getByLabel(/Service of interest/)).toHaveValue("shiatsu");
    await expect(page.getByLabel(/Session length/)).toHaveValue("90");
    // Accepting the privacy notice is never remembered.
    await expect(page.getByLabel(/I have read and accept/)).not.toBeChecked();

    await page.reload();
    await expect(page.getByRole("button", { name: "Send" })).toBeEnabled();
    await expect(page.getByLabel("Name")).toHaveValue("Ana Prueba");
    await expect(page.getByLabel(/Service of interest/)).toHaveValue("shiatsu");
  });

  test("the privacy notice opens in a new tab and the form stays as it is", async ({
    page,
  }) => {
    await page.goto("/contact");
    await expect(page.getByRole("button", { name: "Enviar" })).toBeEnabled();
    await page.getByLabel("Nombre").fill("Ana Prueba");
    const [notice] = await Promise.all([
      page.waitForEvent("popup"),
      page
        .locator("form")
        .getByRole("link", { name: "Aviso de Privacidad" })
        .click(),
    ]);
    await expect(notice).toHaveURL(/\/aviso-de-privacidad$/);
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.locator("#name")).toHaveValue("Ana Prueba");
  });
});

test.describe("contact form: what the visitor sees", () => {
  test("an invalid input has a red border with and without the focus", async ({
    page,
  }) => {
    await page.goto("/contact");
    await page.getByRole("button", { name: "Enviar" }).click();
    const name = page.locator("#name");
    const phone = page.locator("#phone");
    await expect(name).toBeFocused();
    await expect(name).toHaveCSS("border-top-color", DANGER);
    await expect(phone).not.toBeFocused();
    await expect(phone).toHaveCSS("border-top-color", DANGER);

    await phone.focus();
    await expect(phone).toHaveCSS("border-top-color", DANGER);
    await expect(name).toHaveCSS("border-top-color", DANGER);

    // A valid input keeps its own colours.
    await expect(page.locator("#email")).not.toHaveCSS(
      "border-top-color",
      DANGER,
    );
  });

  test("offers WhatsApp and the phone when the form script does not load", async ({
    page,
  }) => {
    // A pattern that also matches the second try: Astro asks for the script of an island
    // again, with `?astro-retry=` at the end, when the first request fails.
    await page.route(/\/_astro\/ContactForm\.[^/]*\.js/, (route) =>
      route.abort(),
    );
    await page.goto("/contact");
    const fallback = page.locator(".cf__fallback");
    await expect(fallback).toBeHidden();
    await expect(
      page.locator("#contact-form button[type=submit]"),
    ).toBeDisabled();

    await expect(fallback).toBeVisible({ timeout: 10_000 });
    await expect(fallback).toContainText("contáctanos directamente");
    await expect(fallback.locator('a[href*="wa.me"]')).toBeVisible();
    await expect(fallback.locator('a[href^="tel:+52"]')).toBeVisible();
  });

  test("shows no such notice once the form works", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.getByRole("button", { name: "Enviar" })).toBeEnabled();
    await expect(page.locator(".cf__fallback")).toHaveCount(0);
    await expect(page.locator("#contact-form noscript")).toHaveCount(0);
  });
});

test.describe("English suggestion for English browsers", () => {
  test.use({ locale: "en-US" });

  test("is offered on the home page but never over the contact form", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("[data-lang-suggest]")).toBeVisible();

    await page.goto("/contact");
    await expect(page.locator("#contact-form")).toBeVisible();
    await expect(page.locator("[data-lang-suggest]")).toHaveCount(0);
  });
});
