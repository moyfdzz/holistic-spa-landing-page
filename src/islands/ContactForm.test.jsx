import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
// eslint-disable-next-line no-restricted-imports -- React's renderer, not code of src/server.
import { renderToString } from "react-dom/server";
import { formCopyDays } from "../data/retention.js";
import { TRACK_EVENT } from "../utils/track.js";
import ContactForm, {
  SEND_TIMEOUT_MS,
  getServiceFromSearch,
} from "./ContactForm.jsx";

const services = [
  { slug: "shiatsu", name: "Masaje Shiatsu", durations: [60, 90, 120] },
  { slug: "facial", name: "Facial", durations: [60] },
  { slug: "prenatal", name: "Masaje prenatal", durations: [60, 90, 120] },
];

/**
 * Renders the form with test values.
 * @param {Partial<import("./ContactForm.jsx").ContactFormProps>} [props] - Values to change.
 * @returns {import("@testing-library/react").RenderResult} The rendered form.
 */
function setup(props = {}) {
  return render(
    <ContactForm
      lang="es"
      web3formsKey="test-key"
      siteName="Masajes Relax Monterrey"
      services={services}
      whatsappUrl="https://wa.me/528180171904"
      phone="+52 81 8017 1904"
      phoneHref="tel:+528180171904"
      privacyHref="/aviso-de-privacidad"
      {...props}
    />,
  );
}

/**
 * Types a value in the field with the given label.
 * @param {string | RegExp} label - The label text.
 * @param {string} value - The text to type.
 */
function type(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/**
 * Waits for the window that shows a failed send.
 * @param {string} [name] - Its heading.
 * @returns {Promise<HTMLElement>} The open window.
 */
async function failureDialog(name = "Mensaje no enviado") {
  const dialog = await screen.findByRole("alertdialog", { name });
  expect(dialog).toHaveAttribute("open");
  return dialog;
}

/**
 * Finds the line that stays under the form after a failed send.
 * @returns {HTMLElement} The container of the line. Empty when nothing failed.
 */
function failureLine() {
  return /** @type {HTMLElement} */ (document.querySelector(".cf__status"));
}

/** Fills every required field with valid values, with email as the reply method. */
function fillValid() {
  type("Nombre", "Ana García");
  fireEvent.change(screen.getByLabelText(/Cómo prefieres/), {
    target: { value: "email" },
  });
  type("Correo Electrónico", "ana@example.com");
  fireEvent.click(screen.getByLabelText(/He leído y acepto/));
}

describe("getServiceFromSearch", () => {
  it("returns a known service and ignores everything else", () => {
    const slugs = ["shiatsu", "prenatal"];
    expect(getServiceFromSearch("?service=shiatsu", slugs)).toBe("shiatsu");
    expect(getServiceFromSearch("?service=nope", slugs)).toBe("");
    expect(getServiceFromSearch("", slugs)).toBe("");
  });
});

describe("ContactForm", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/contact");
    sessionStorage.clear();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("shows inline errors for an empty form, without alert() or sending", () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

    const name = screen.getByLabelText("Nombre");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAttribute("aria-describedby", "name-error");
    expect(screen.getByText("Por favor, ingresa tu nombre.")).toHaveAttribute(
      "role",
      "alert",
    );
    expect(
      screen.getByText(/Necesitas aceptar el Aviso de Privacidad/),
    ).toBeInTheDocument();
    expect(name).toHaveFocus();
    expect(fetch).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("clears an error when the person fixes the field", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    type("Nombre", "Ana");
    expect(screen.getByLabelText("Nombre")).toHaveAttribute(
      "aria-invalid",
      "false",
    );
  });

  it("starts with WhatsApp as the reply method and asks for the phone, not the email", () => {
    setup();
    const method = screen.getByLabelText(/Cómo prefieres/);
    expect(method).toHaveValue("whatsapp");
    expect(
      Array.from(method.querySelectorAll("option")).map((o) => o.value),
    ).toEqual(["whatsapp", "phone", "email"]);

    const phone = screen.getByLabelText("Teléfono");
    expect(phone).toBeRequired();
    expect(phone).toHaveAttribute("aria-required", "true");
    const email = screen.getByLabelText("Correo Electrónico (opcional)");
    expect(email).not.toBeRequired();
    expect(email).toHaveAttribute("aria-required", "false");

    type("Nombre", "Ana García");
    fireEvent.click(screen.getByLabelText(/He leído y acepto/));
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(
      screen.getByText(/ingresa tu número de teléfono/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/ingresa tu correo/)).toBeNull();
    expect(phone).toHaveFocus();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("makes the labels and the required marks follow the reply method", () => {
    setup();
    const method = screen.getByLabelText(/Cómo prefieres/);
    fireEvent.change(method, { target: { value: "email" } });
    expect(screen.getByLabelText("Correo Electrónico")).toBeRequired();
    expect(screen.getByLabelText("Teléfono (opcional)")).not.toBeRequired();

    fireEvent.change(method, { target: { value: "phone" } });
    expect(screen.getByLabelText("Teléfono")).toBeRequired();
    expect(
      screen.getByLabelText("Correo Electrónico (opcional)"),
    ).not.toBeRequired();
  });

  it("clears the old phone and email errors when the reply method changes", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(screen.getByText(/ingresa tu número de teléfono/)).toBeVisible();

    fireEvent.change(screen.getByLabelText(/Cómo prefieres/), {
      target: { value: "email" },
    });
    expect(screen.queryByText(/ingresa tu número de teléfono/)).toBeNull();
    expect(screen.getByLabelText("Teléfono (opcional)")).toHaveAttribute(
      "aria-invalid",
      "false",
    );
    // The errors of the other fields stay.
    expect(screen.getByText("Por favor, ingresa tu nombre.")).toBeVisible();
  });

  it("sends a WhatsApp request with the phone cleaned and no email field", async () => {
    vi.mocked(fetch).mockResolvedValue(
      /** @type {Response} */ ({
        ok: true,
        json: async () => ({ success: true }),
      }),
    );
    setup();
    type("Nombre", "Ana García");
    type("Teléfono", "\u202a+52 1 (81) 8017-1904\u202c");
    fireEvent.click(screen.getByLabelText(/He leído y acepto/));
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, options] = vi.mocked(fetch).mock.calls[0];
    const body = JSON.parse(String(options?.body));
    expect(body).toMatchObject({
      name: "Ana García",
      phone: "8180171904",
      contact_method: "whatsapp",
    });
    expect(body).not.toHaveProperty("email");
  });

  it("suggests a fix for a mistyped email without blocking the form", async () => {
    vi.mocked(fetch).mockResolvedValue(
      /** @type {Response} */ ({
        ok: true,
        json: async () => ({ success: true }),
      }),
    );
    setup();
    fillValid();
    expect(screen.queryByRole("button", { name: /Quisiste decir/ })).toBeNull();

    type("Correo Electrónico", "ana@gmial.con");
    const hint = screen.getByRole("button", {
      name: "¿Quisiste decir ana@gmail.com?",
    });
    expect(screen.getByLabelText("Correo Electrónico")).toHaveAttribute(
      "aria-describedby",
      "email-hint",
    );
    fireEvent.click(hint);
    expect(screen.getByLabelText("Correo Electrónico")).toHaveFocus();
    expect(screen.getByLabelText("Correo Electrónico")).toHaveValue(
      "ana@gmail.com",
    );
    expect(screen.queryByRole("button", { name: /Quisiste decir/ })).toBeNull();

    // The email as typed may be right: the form still sends it.
    type("Correo Electrónico", "ana@example.con");
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, options] = vi.mocked(fetch).mock.calls[0];
    expect(JSON.parse(String(options?.body))).toMatchObject({
      email: "ana@example.con",
    });
  });

  it("sends the form, shows a confirmation and clears the fields", async () => {
    vi.mocked(fetch).mockResolvedValue(
      /** @type {Response} */ ({
        ok: true,
        json: async () => ({ success: true }),
      }),
    );
    setup();
    fillValid();
    fireEvent.change(screen.getByLabelText(/Servicio de interés/), {
      target: { value: "prenatal" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

    await waitFor(() =>
      expect(document.querySelector("dialog")).toHaveAttribute("open"),
    );
    expect(
      screen.getByRole("heading", { name: "¡Mensaje enviado!" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Gracias/)).toBeInTheDocument();
    const [url, options] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("https://api.web3forms.com/submit");
    const body = JSON.parse(String(options?.body));
    expect(body).toMatchObject({
      access_key: "test-key",
      name: "Ana García",
      email: "ana@example.com",
      service: "prenatal",
      contact_method: "email",
      botcheck: false,
    });
    expect(screen.getByLabelText("Nombre")).toHaveValue("");
  });

  it("closes the confirmation with its button", async () => {
    vi.mocked(fetch).mockResolvedValue(
      /** @type {Response} */ ({
        ok: true,
        json: async () => ({ success: true }),
      }),
    );
    setup();
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() =>
      expect(document.querySelector("dialog")).toHaveAttribute("open"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(document.querySelector("dialog")).not.toHaveAttribute("open");
  });

  it("opens a window with the failure and a WhatsApp button when sending fails", async () => {
    vi.mocked(fetch).mockResolvedValue(
      /** @type {Response} */ ({
        ok: false,
        json: async () => ({ success: false }),
      }),
    );
    setup();
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

    const dialog = await failureDialog();
    expect(dialog).toHaveAccessibleDescription(/No pudimos enviar/);
    const whatsapp = within(dialog).getByRole("link", {
      name: "Escribir por WhatsApp",
    });
    expect(whatsapp).toHaveAttribute("href", "https://wa.me/528180171904");
    expect(whatsapp).toHaveAttribute("target", "_blank");
    expect(whatsapp).toHaveAttribute("rel", "noopener noreferrer");
    expect(
      within(dialog).getByRole("button", { name: "Cerrar" }),
    ).toBeInTheDocument();
    // The confirmation is another window, and it stays closed.
    expect(document.querySelectorAll("dialog[open]")).toHaveLength(1);
    expect(screen.queryByText("¡Mensaje enviado!")).toBeNull();
    expect(screen.getByLabelText("Nombre")).toHaveValue("Ana García");
  });

  it("shows the same window when the network fails", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("offline"));
    setup();
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await failureDialog()).toHaveAccessibleDescription(
      /No pudimos enviar/,
    );
  });

  it("keeps the failure under the form after the window is closed, and goes back to Send", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("offline"));
    setup();
    fillValid();
    type("¿Qué tienes en mente?", "Hola");
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    const dialog = await failureDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cerrar" }));

    await waitFor(() => expect(dialog).not.toHaveAttribute("open"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(failureLine()).toHaveTextContent(/No pudimos enviar/);
    expect(
      within(failureLine()).getByRole("link", {
        name: "Escribir por WhatsApp",
      }),
    ).toHaveAttribute("href", "https://wa.me/528180171904");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Enviar" })).toHaveFocus(),
    );
    expect(screen.getByLabelText("Nombre")).toHaveValue("Ana García");
    expect(screen.getByLabelText("¿Qué tienes en mente?")).toHaveValue("Hola");
    expect(screen.getByLabelText(/He leído y acepto/)).toBeChecked();
  });

  it("announces the failure once: the line under the form is not a live region", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("offline"));
    setup();
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await failureDialog();
    expect(failureLine()).toHaveTextContent(/No pudimos enviar/);
    expect(failureLine()).not.toHaveAttribute("role");
    expect(failureLine()).not.toHaveAttribute("aria-live");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("opens the window again when the next send fails too", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("offline"));
    setup();
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    const dialog = await failureDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(dialog).not.toHaveAttribute("open"));

    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await failureDialog();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("clears the failure once a later send works", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));
    vi.mocked(fetch).mockResolvedValue(
      /** @type {Response} */ ({
        ok: true,
        json: async () => ({ success: true }),
      }),
    );
    setup();
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    const dialog = await failureDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(dialog).not.toHaveAttribute("open"));

    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(
      await screen.findByRole("heading", { name: "¡Mensaje enviado!" }),
    ).toBeInTheDocument();
    expect(failureLine()).toBeEmptyDOMElement();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("on a browser without showModal, takes the visitor to the failure and closes it on the next send", async () => {
    const showModal = HTMLDialogElement.prototype.showModal;
    // @ts-expect-error -- an old browser has no such method.
    HTMLDialogElement.prototype.showModal = undefined;
    try {
      vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));
      vi.mocked(fetch).mockResolvedValue(
        /** @type {Response} */ ({
          ok: true,
          json: async () => ({ success: true }),
        }),
      );
      setup();
      fillValid();
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      const dialog = await failureDialog();
      expect(
        within(dialog).getByRole("link", { name: "Escribir por WhatsApp" }),
      ).toHaveFocus();

      // Not modal there: the form behind it can be sent again.
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      expect(
        await screen.findByRole("heading", { name: "¡Mensaje enviado!" }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(document.querySelectorAll("dialog[open]")).toHaveLength(1);
    } finally {
      HTMLDialogElement.prototype.showModal = showModal;
    }
  });

  it("shows the failure window in English on the English page", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("offline"));
    setup({ lang: "en" });
    type("Name", "Ana García");
    type("Phone", "8112345678");
    fireEvent.click(screen.getByLabelText(/I have read and accept/));
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const dialog = await failureDialog("Message not sent");
    expect(dialog).toHaveAccessibleDescription(/We couldn't send your message/);
    expect(
      within(dialog).getByRole("link", { name: "Message on WhatsApp" }),
    ).toHaveAttribute("href", "https://wa.me/528180171904");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(dialog).not.toHaveAttribute("open"));
    expect(failureLine()).toHaveTextContent(/We couldn't send your message/);
  });

  describe("while Web3Forms does not answer", () => {
    /**
     * Makes `fetch` wait until the form gives up, as a request with no answer does.
     * @returns {{ signals: AbortSignal[] }} The signals the form passed to `fetch`.
     */
    function neverAnswer() {
      /** @type {AbortSignal[]} */
      const signals = [];
      vi.mocked(fetch).mockImplementation(
        (_url, options) =>
          new Promise((_resolve, reject) => {
            const signal = /** @type {AbortSignal} */ (options?.signal);
            signals.push(signal);
            signal.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError")),
            );
          }),
      );
      return { signals };
    }

    it("gives up after the time limit, shows WhatsApp and keeps the fields", async () => {
      vi.useFakeTimers();
      /** @type {string[]} */
      const errors = [];
      /** @param {Event} event - An event reported by the form. */
      const listener = (event) => {
        const { type, props } = /** @type {CustomEvent} */ (event).detail;
        if (type === "form_error") errors.push(props.type);
      };
      document.addEventListener(TRACK_EVENT, listener);
      const { signals } = neverAnswer();
      setup();
      fillValid();
      type("¿Qué tienes en mente?", "Hola");
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(SEND_TIMEOUT_MS - 1);
      });
      expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
      expect(signals[0].aborted).toBe(false);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      document.removeEventListener(TRACK_EVENT, listener);
      expect(signals[0].aborted).toBe(true);
      const dialog = screen.getByRole("alertdialog", {
        name: "Mensaje no enviado",
      });
      expect(dialog).toHaveAccessibleDescription(/No pudimos enviar/);
      expect(
        within(dialog).getByRole("link", { name: "Escribir por WhatsApp" }),
      ).toHaveAttribute("href", "https://wa.me/528180171904");
      expect(failureLine()).toHaveTextContent(/No pudimos enviar/);
      expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled();
      expect(screen.getByLabelText("Nombre")).toHaveValue("Ana García");
      expect(screen.getByLabelText("¿Qué tienes en mente?")).toHaveValue(
        "Hola",
      );
      expect(screen.getByLabelText(/He leído y acepto/)).toBeChecked();
      expect(errors).toEqual(["timeout"]);
    });

    it("does not let the fields change while sending", async () => {
      neverAnswer();
      setup();
      fillValid();
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      await waitFor(() => expect(fetch).toHaveBeenCalled());

      const name = screen.getByLabelText("Nombre");
      expect(name).toHaveAttribute("readonly");
      expect(screen.getByLabelText("¿Qué tienes en mente?")).toHaveAttribute(
        "readonly",
      );
      expect(document.getElementById("contact-form")).toHaveAttribute(
        "aria-busy",
        "true",
      );
      type("Nombre", "Otro nombre");
      fireEvent.change(screen.getByLabelText(/Servicio de interés/), {
        target: { value: "shiatsu" },
      });
      fireEvent.click(screen.getByLabelText(/He leído y acepto/));
      expect(name).toHaveValue("Ana García");
      expect(screen.getByLabelText(/Servicio de interés/)).toHaveValue("");
      expect(screen.getByLabelText(/He leído y acepto/)).toBeChecked();
      expect(window.location.search).toBe("");
    });
  });

  it("stops the time limit once the answer arrives", async () => {
    vi.useFakeTimers();
    vi.mocked(fetch).mockResolvedValue(
      /** @type {Response} */ ({
        ok: true,
        json: async () => ({ success: true }),
      }),
    );
    setup();
    fillValid();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    });
    const [, options] = vi.mocked(fetch).mock.calls[0];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEND_TIMEOUT_MS * 2);
    });
    expect(options?.signal?.aborted).toBe(false);
    expect(document.querySelector("dialog")).toHaveAttribute("open");
  });

  describe("the draft", () => {
    /**
     * Reads what the form saved in the tab.
     * @returns {Record<string, string> | null} The draft, or null when there is none.
     */
    const saved = () =>
      JSON.parse(sessionStorage.getItem("contact-draft") ?? "null");

    it("gives back what was typed when the page is opened again, never the consent", () => {
      const first = setup();
      type("Nombre", "Ana García");
      type("Teléfono", "8112345678");
      type("¿Qué tienes en mente?", "Hola");
      fireEvent.change(screen.getByLabelText(/Cómo prefieres/), {
        target: { value: "phone" },
      });
      fireEvent.change(screen.getByLabelText(/Servicio de interés/), {
        target: { value: "shiatsu" },
      });
      fireEvent.change(screen.getByLabelText(/Duración de la sesión/), {
        target: { value: "90" },
      });
      fireEvent.click(screen.getByLabelText(/He leído y acepto/));
      expect(saved()).not.toHaveProperty("consent");
      first.unmount();

      // The other language, with no service in the address: the draft brings it.
      window.history.replaceState({}, "", "/en/contact");
      setup({ lang: "en" });
      expect(screen.getByLabelText("Name")).toHaveValue("Ana García");
      expect(screen.getByLabelText("Phone")).toHaveValue("8112345678");
      expect(screen.getByLabelText("What do you have in mind?")).toHaveValue(
        "Hola",
      );
      expect(screen.getByLabelText(/How would you like/)).toHaveValue("phone");
      expect(screen.getByLabelText(/Service of interest/)).toHaveValue(
        "shiatsu",
      );
      expect(screen.getByLabelText(/Session length/)).toHaveValue("90");
      expect(screen.getByLabelText(/I have read and accept/)).not.toBeChecked();
    });

    it("lets the service in the address win over the one in the draft", () => {
      const first = setup();
      type("Nombre", "Ana García");
      fireEvent.change(screen.getByLabelText(/Servicio de interés/), {
        target: { value: "shiatsu" },
      });
      first.unmount();

      window.history.replaceState({}, "", "/contact?service=prenatal");
      setup();
      expect(screen.getByLabelText(/Servicio de interés/)).toHaveValue(
        "prenatal",
      );
      expect(screen.getByLabelText("Nombre")).toHaveValue("Ana García");
    });

    it("ignores a service or a reply method that does not exist", () => {
      sessionStorage.setItem(
        "contact-draft",
        JSON.stringify({ name: "Ana", service: "nope", method: "fax" }),
      );
      setup();
      expect(screen.getByLabelText("Nombre")).toHaveValue("Ana");
      expect(screen.getByLabelText(/Servicio de interés/)).toHaveValue("");
      expect(screen.getByLabelText(/Cómo prefieres/)).toHaveValue("whatsapp");
    });

    it("is removed once the message was sent", async () => {
      vi.mocked(fetch).mockResolvedValue(
        /** @type {Response} */ ({
          ok: true,
          json: async () => ({ success: true }),
        }),
      );
      setup();
      fillValid();
      expect(saved()).toMatchObject({ name: "Ana García" });
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      await waitFor(() =>
        expect(document.querySelector("dialog")).toHaveAttribute("open"),
      );
      expect(saved()).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
      expect(saved()).toBeNull();
    });

    it("stays when sending fails", async () => {
      vi.mocked(fetch).mockRejectedValue(new Error("offline"));
      setup();
      fillValid();
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      await failureDialog();
      expect(saved()).toMatchObject({ name: "Ana García" });
    });
  });

  it("writes the chosen service in the address, and removes it when it is cleared", () => {
    setup();
    const service = screen.getByLabelText(/Servicio de interés/);
    fireEvent.change(service, { target: { value: "shiatsu" } });
    expect(window.location.search).toBe("?service=shiatsu");
    fireEvent.change(service, { target: { value: "" } });
    expect(window.location.search).toBe("");
  });

  it("asks not to write health details in the message, and ties the note to the field", () => {
    setup();
    const note = screen.getByText(/no escribas aquí datos de salud/);
    expect(note).toHaveAttribute("id", "message-hint");
    expect(document.getElementById("message")).toHaveAttribute(
      "aria-describedby",
      "message-hint",
    );
  });

  it("shows a short privacy notice with who keeps the message and for how long, and a link to the full one", () => {
    setup();
    const link = screen.getByRole("link", { name: "Lee el aviso completo" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    const notice = link.closest("p");
    expect(notice).toHaveTextContent("Masajes Relax Monterrey");
    expect(notice).toHaveTextContent(`Web3Forms`);
    expect(notice).toHaveTextContent(`${formCopyDays} días`);
  });

  it("opens the privacy notice in a new tab, so the form stays as it is", () => {
    setup();
    const link = screen.getByRole("link", { name: "Aviso de Privacidad" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("offers WhatsApp and the phone in the server HTML, until the form comes to life", () => {
    const html = renderToString(
      <ContactForm
        lang="es"
        web3formsKey="test-key"
        siteName="Masajes Relax Monterrey"
        services={services}
        whatsappUrl="https://wa.me/528180171904"
        phone="+52 81 8017 1904"
        phoneHref="tel:+528180171904"
        privacyHref="/aviso-de-privacidad"
      />,
    );
    const page = document.createElement("div");
    page.innerHTML = html;
    const fallback = page.querySelector(".cf__fallback");
    expect(fallback).toHaveTextContent(/tardando en cargar/);
    expect(
      Array.from(fallback?.querySelectorAll("a") ?? []).map((a) =>
        a.getAttribute("href"),
      ),
    ).toEqual(["https://wa.me/528180171904", "tel:+528180171904"]);
    expect(page.querySelector("noscript")).toBeNull();

    setup();
    expect(document.querySelector(".cf__fallback")).toBeNull();
  });

  it("says the form is unavailable when there is no access key", async () => {
    setup({ web3formsKey: "" });
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    const dialog = await failureDialog();
    expect(dialog).toHaveAccessibleDescription(/no está disponible/);
    expect(
      within(dialog).getByRole("link", { name: "Escribir por WhatsApp" }),
    ).toHaveAttribute("href", "https://wa.me/528180171904");
    expect(failureLine()).toHaveTextContent(/no está disponible/);
    expect(fetch).not.toHaveBeenCalled();
    expect(document.querySelector('input[name="access_key"]')).toBeNull();
  });

  it("never posts the form by itself: sending goes through JavaScript only", () => {
    setup();
    const form = document.getElementById("contact-form");
    expect(form).not.toHaveAttribute("action");
    expect(document.querySelector('input[name="access_key"]')).toBeNull();
    expect(document.querySelector('input[name="redirect"]')).toBeNull();
    expect(
      document.querySelector('input[name="botcheck"]'),
    ).toBeInTheDocument();
  });

  it("preselects the service from the address", () => {
    window.history.replaceState({}, "", "/contact?service=shiatsu");
    setup();
    expect(screen.getByLabelText(/Servicio de interés/)).toHaveValue("shiatsu");
  });

  it("offers the lengths of the chosen service and nothing before that", () => {
    setup();
    expect(screen.queryByLabelText(/Duración de la sesión/)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Servicio de interés/), {
      target: { value: "shiatsu" },
    });
    const select = screen.getByLabelText(/Duración de la sesión/);
    expect(select).toHaveValue("");
    expect(
      Array.from(select.querySelectorAll("option")).map((o) => o.value),
    ).toEqual(["", "60", "90", "120"]);

    fireEvent.change(select, { target: { value: "90" } });
    expect(select).toHaveValue("90");
  });

  it("picks the only length of a facial and clears a length that no longer exists", () => {
    setup();
    const service = screen.getByLabelText(/Servicio de interés/);
    fireEvent.change(service, { target: { value: "shiatsu" } });
    fireEvent.change(screen.getByLabelText(/Duración de la sesión/), {
      target: { value: "120" },
    });

    fireEvent.change(service, { target: { value: "facial" } });
    const select = screen.getByLabelText(/Duración de la sesión/);
    expect(select).toHaveValue("60");
    expect(select.querySelectorAll("option")).toHaveLength(2);
  });

  it("keeps the chosen length when the list of services is passed again", () => {
    const view = setup();
    fireEvent.change(screen.getByLabelText(/Servicio de interés/), {
      target: { value: "shiatsu" },
    });
    fireEvent.change(screen.getByLabelText(/Duración de la sesión/), {
      target: { value: "90" },
    });
    view.rerender(
      <ContactForm
        lang="es"
        web3formsKey="test-key"
        siteName="Masajes Relax Monterrey"
        services={[...services]}
        whatsappUrl="https://wa.me/528180171904"
        phone="+52 81 8017 1904"
        phoneHref="tel:+528180171904"
        privacyHref="/aviso-de-privacidad"
      />,
    );
    expect(screen.getByLabelText(/Duración de la sesión/)).toHaveValue("90");
  });

  it("sends the chosen length with the message", async () => {
    vi.mocked(fetch).mockResolvedValue(
      /** @type {Response} */ ({
        ok: true,
        json: async () => ({ success: true }),
      }),
    );
    setup();
    fillValid();
    fireEvent.change(screen.getByLabelText(/Servicio de interés/), {
      target: { value: "shiatsu" },
    });
    fireEvent.change(screen.getByLabelText(/Duración de la sesión/), {
      target: { value: "90" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, options] = vi.mocked(fetch).mock.calls[0];
    expect(JSON.parse(String(options?.body))).toMatchObject({
      service: "shiatsu",
      duration: "90 min",
    });
  });

  describe("when React arrives after the visitor started the form", () => {
    /** @type {(() => void) | undefined} */
    let unmount;
    /** @type {string[]} The names of the events reported so far. */
    let reported;
    /** @param {Event} event - An event reported by the form. */
    const listener = (event) => {
      reported.push(/** @type {CustomEvent} */ (event).detail.type);
    };

    beforeEach(() => {
      reported = [];
      document.addEventListener(TRACK_EVENT, listener);
    });

    afterEach(() => {
      act(() => unmount?.());
      document.removeEventListener(TRACK_EVENT, listener);
      document.body.innerHTML = "";
    });

    /**
     * Puts the server HTML on the page, lets the visitor act on it, then hydrates it.
     * @param {() => void} visit - What the visitor does before React arrives.
     */
    function hydrateAfter(visit) {
      const form = (
        <ContactForm
          lang="es"
          web3formsKey="test-key"
          siteName="Masajes Relax Monterrey"
          services={services}
          whatsappUrl="https://wa.me/528180171904"
          phone="+52 81 8017 1904"
          phoneHref="tel:+528180171904"
          privacyHref="/aviso-de-privacidad"
        />
      );
      const container = document.createElement("div");
      container.innerHTML = renderToString(form);
      document.body.append(container);
      visit();
      act(() => {
        const root = hydrateRoot(container, form);
        unmount = () => root.unmount();
      });
    }

    /**
     * Finds a field of the server HTML.
     * @param {string} id - The field id.
     * @returns {HTMLInputElement} The field.
     */
    const field = (id) =>
      /** @type {HTMLInputElement} */ (document.getElementById(id));

    it("keeps what was typed and chosen, and sends it", async () => {
      vi.mocked(fetch).mockResolvedValue(
        /** @type {Response} */ ({
          ok: true,
          json: async () => ({ success: true }),
        }),
      );
      hydrateAfter(() => {
        field("name").value = "Ana García";
        field("email").value = "ana@example.com";
        field("phone").value = "8112345678";
        field("message").value = "Hola";
        field("service").value = "shiatsu";
        field("contact-method").value = "phone";
        field("consent").checked = true;
      });

      expect(field("name")).toHaveValue("Ana García");
      expect(field("message")).toHaveValue("Hola");
      expect(field("service")).toHaveValue("shiatsu");
      expect(field("consent")).toBeChecked();
      expect(screen.getByLabelText(/Duración de la sesión/)).toHaveValue("");

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      });
      const [, options] = vi.mocked(fetch).mock.calls[0];
      expect(JSON.parse(String(options?.body))).toMatchObject({
        name: "Ana García",
        email: "ana@example.com",
        phone: "8112345678",
        message: "Hola",
        service: "shiatsu",
        contact_method: "phone",
      });
    });

    it("reports the start when only the reply method was changed", () => {
      hydrateAfter(() => {
        field("contact-method").value = "email";
      });
      expect(reported).toEqual(["form_start"]);
      expect(field("contact-method")).toHaveValue("email");
    });

    it("picks the only length of a facial chosen early", () => {
      hydrateAfter(() => {
        field("service").value = "facial";
      });
      expect(screen.getByLabelText(/Duración de la sesión/)).toHaveValue("60");
    });

    it("lets the early choice win over the service in the address", () => {
      window.history.replaceState({}, "", "/contact?service=shiatsu");
      hydrateAfter(() => {
        field("service").value = "prenatal";
      });
      expect(field("service")).toHaveValue("prenatal");
    });

    it("reports the start once when a field already has the focus", () => {
      hydrateAfter(() => field("name").focus());
      expect(reported).toEqual(["form_start"]);
      act(() => field("email").focus());
      expect(reported).toEqual(["form_start"]);
    });

    it("reports the start when the visitor typed and then left the form", () => {
      hydrateAfter(() => {
        field("name").value = "Ana";
      });
      expect(reported).toEqual(["form_start"]);
    });

    it("reports nothing when the form was not touched", () => {
      window.history.replaceState({}, "", "/contact?service=shiatsu");
      hydrateAfter(() => {});
      expect(reported).toEqual([]);
    });
  });

  it("speaks English on the English page", () => {
    setup({ lang: "en" });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByText("Please enter your name.")).toBeInTheDocument();
    expect(
      screen.getByLabelText(/I have read and accept the/),
    ).toBeInTheDocument();
  });
});
