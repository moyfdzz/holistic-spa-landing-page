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

/**
 * Checks the window of a failed send: the error, a WhatsApp button and the focus inside.
 * @param {import("@playwright/test").Page} page - The contact page, after a send failed.
 * @param {{ title: string, text: string, whatsapp: string }} [texts] - Its texts. Spanish by default.
 * @returns {Promise<import("@playwright/test").Locator>} The open window.
 */
async function expectFailureDialog(
  page,
  texts = {
    title: "Mensaje no enviado",
    text: "No pudimos enviar tu mensaje",
    whatsapp: "Escribir por WhatsApp",
  },
) {
  const dialog = page.getByRole("alertdialog", { name: texts.title });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(texts.text);
  const whatsapp = dialog.getByRole("link", { name: texts.whatsapp });
  await expect(whatsapp).toHaveAttribute("href", /wa\.me/);
  await expect(whatsapp).toHaveAttribute("target", "_blank");
  // The window is modal: the focus starts on its main button, not on the page behind.
  await expect(whatsapp).toBeFocused();
  await expect(dialog).toBeInViewport();
  return dialog;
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
    const dialog = await expectFailureDialog(page);
    await dialog.getByRole("button", { name: "Cerrar" }).click();
    await expect(dialog).toBeHidden();

    // What stays: the error under the form with its WhatsApp link, and the focus on Send.
    const message = page.locator(".cf__status .cf__message");
    await expect(message).toContainText("No pudimos enviar tu mensaje");
    await expect(
      message.getByRole("link", { name: "Escribir por WhatsApp" }),
    ).toHaveAttribute("href", /wa\.me/);
    await expect(message).toBeInViewport();
    await expect(page.getByRole("button", { name: "Enviar" })).toBeFocused();
    await expect(page.locator("#name")).toHaveValue("Ana Prueba");
    await expect(page.locator("#phone")).toHaveValue("8112345678");
    await expect(page.locator("#message")).toHaveValue("Hola, es una prueba");
    await expect(page.locator("#consent")).toBeChecked();
    expect(requests).toBeGreaterThan(0);
    release();
  });

  test("shows the error in a window with WhatsApp when the network fails", async ({
    page,
  }) => {
    await page.route(WEB3FORMS, (route) => route.abort());
    await page.goto("/contact");
    await fillValid(page);
    await page.getByRole("button", { name: "Enviar" }).click();
    const dialog = await expectFailureDialog(page);
    // Neither a second window nor a live region says the same thing again.
    await expect(page.locator("dialog[open]")).toHaveCount(1);
    await expect(
      page.locator("#contact-form [role=status], #contact-form [aria-live]"),
    ).toHaveCount(0);

    // The focus never reaches the page behind: after the last button it goes to the
    // browser's own bar (the body, as the page sees it) and comes back to the window.
    const reached = new Set();
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press("Tab");
      reached.add(
        await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return "browser";
          return el.closest("dialog[open]") ? el.tagName : "page";
        }),
      );
    }
    expect(reached.has("page")).toBe(false);
    expect(reached.has("BUTTON")).toBe(true);
    expect(reached.has("A")).toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    const message = page.locator(".cf__status .cf__message");
    await expect(message).toContainText("No pudimos enviar tu mensaje");
    await expect(message).toBeInViewport();
    await expect(page.getByRole("button", { name: "Enviar" })).toBeFocused();
    await expect(page.locator("#name")).toHaveValue("Ana Prueba");
    await expect(page.locator("#phone")).toHaveValue("8112345678");
    await expect(page.locator("#message")).toHaveValue("Hola, es una prueba");
    await expect(page.locator("#consent")).toBeChecked();

    // The draft is still there after a reload.
    await page.reload();
    await expect(page.locator("#name")).toHaveValue("Ana Prueba");
  });

  test("the failure window closes with a click outside it and opens again on the next failure", async ({
    page,
  }) => {
    await page.route(WEB3FORMS, (route) => route.abort());
    await page.goto("/contact");
    await fillValid(page);
    await page.getByRole("button", { name: "Enviar" }).click();
    const dialog = await expectFailureDialog(page);
    // The top left corner of the screen is the dark backdrop on a phone and on a desktop.
    await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
    await expect(page.locator(".cf__status .cf__message")).toBeVisible();

    await page.getByRole("button", { name: "Enviar" }).click();
    await expectFailureDialog(page);
  });

  test("shows the failure window in English on the English page", async ({
    page,
  }) => {
    await page.route(WEB3FORMS, (route) => route.abort());
    await page.goto("/en/contact");
    await expect(page.getByRole("button", { name: "Send" })).toBeEnabled();
    await page.getByLabel("Name").fill("Ana Prueba");
    await page.getByLabel("Phone", { exact: true }).fill("8112345678");
    await page.getByLabel(/I have read and accept/).check();
    await page.getByRole("button", { name: "Send" }).click();

    const dialog = await expectFailureDialog(page, {
      title: "Message not sent",
      text: "We couldn't send your message",
      whatsapp: "Message on WhatsApp",
    });
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator(".cf__status .cf__message")).toContainText(
      "We couldn't send your message",
    );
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
    // The confirmation is as before: one button, and no failure anywhere.
    const confirmation = page.getByRole("dialog", {
      name: "¡Mensaje enviado!",
    });
    await expect(confirmation.getByRole("button")).toHaveText("Cerrar");
    await expect(confirmation.getByRole("link")).toHaveCount(0);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(page.locator(".cf__status .cf__message")).toHaveCount(0);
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

  test("the form asks not to write health details and shows the short privacy notice, in both languages", async ({
    page,
  }) => {
    await page.goto("/contact");
    const form = page.locator("form");
    await expect(
      form.getByText(/no escribas aquí datos de salud/),
    ).toBeVisible();
    await expect(
      form.getByRole("link", { name: "Lee el aviso completo" }),
    ).toHaveAttribute("href", /\/aviso-de-privacidad$/);

    await page.goto("/en/contact");
    await expect(
      form.getByText(/do not write health details here/),
    ).toBeVisible();
    await expect(
      form.getByRole("link", { name: "Read the full notice" }),
    ).toHaveAttribute("href", /\/en\/privacy-notice$/);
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
