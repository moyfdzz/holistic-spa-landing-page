import { useCallback, useEffect, useRef, useState } from "react";
import "./ContactForm.css";
import { site } from "../config/site.js";
import { formCopyDays } from "../data/retention.js";
import { useTranslations } from "../i18n/utils.js";
import { clearDraft, readDraft, saveDraft } from "../utils/contactDraft.js";
import {
  normalizePhone,
  suggestEmail,
  validateContactForm,
} from "../utils/contactValidation.js";
import { track } from "../utils/track.js";
import StatusDialog from "./StatusDialog.jsx";

const ENDPOINT = "https://api.web3forms.com/submit";

/** @type {import("../utils/contactValidation.js").ContactField[]} */
const FIELD_ORDER = ["name", "email", "phone", "message", "consent"];

/** The reply method chosen when the page loads: clients book by WhatsApp. */
const DEFAULT_METHOD = "whatsapp";

/** @type {("email" | "whatsapp" | "phone")[]} */
const METHODS = ["whatsapp", "phone", "email"];

/**
 * How long the form waits for Web3Forms before it gives up, so the visitor is never left
 * looking at "Sending…" with no way out.
 */
export const SEND_TIMEOUT_MS = 15000;

/**
 * Writes the chosen service in the address without loading the page again, so a reload or
 * a change of language keeps it.
 * @param {string} slug - The chosen service. Empty when none is chosen.
 * @returns {void}
 */
function showServiceInAddress(slug) {
  const url = new URL(window.location.href);
  if (slug) url.searchParams.set("service", slug);
  else url.searchParams.delete("service");
  window.history.replaceState(window.history.state, "", url);
}

/**
 * Finds the service named in a `?service=<slug>` address.
 * @param {string} search - The query string, for example `?service=shiatsu`.
 * @param {string[]} slugs - The slugs of the services that exist.
 * @returns {string} The slug, or an empty string when it is missing or unknown.
 */
export function getServiceFromSearch(search, slugs) {
  const slug = new URLSearchParams(search).get("service") ?? "";
  return slugs.includes(slug) ? slug : "";
}

/**
 * Picks the session length to show after the service changes: the lengths depend on the
 * service, so the choice stays only if it still exists, and a single option is picked
 * (facials).
 * @param {number[]} options - Lengths the service offers.
 * @param {string} chosen - The length chosen before.
 * @returns {string} The length, or an empty string when the visitor has to choose.
 */
function keepDuration(options, chosen) {
  if (options.length === 1) return String(options[0]);
  return options.map(String).includes(chosen) ? chosen : "";
}

/**
 * Reads what the visitor typed or chose before React took over: until then the fields are
 * plain HTML, and the next render would write the empty state over them.
 * @param {HTMLFormElement} form - The form, not rendered again yet.
 * @returns {{ name: string, email: string, phone: string, message: string, method: "email" | "whatsapp" | "phone", service: string, consent: boolean }} The values on the page.
 */
function readEarlyValues(form) {
  const data = new FormData(form);
  /**
   * Reads one text field.
   * @param {string} name - Name of the field.
   * @returns {string} Its text.
   */
  const text = (name) => String(data.get(name) ?? "");
  return {
    name: text("name"),
    email: text("email"),
    phone: text("phone"),
    message: text("message"),
    method: /** @type {"email" | "whatsapp" | "phone"} */ (
      text("contact_method")
    ),
    service: text("service"),
    consent: data.has("consent"),
  };
}

/**
 * @typedef {object} ContactFormProps
 * @property {"es" | "en"} lang - Language of the form.
 * @property {string} web3formsKey - Public Web3Forms access key. Empty when it is not configured.
 * @property {string} siteName - Business name, used in the email subject.
 * @property {{ slug: string, name: string, durations: number[] }[]} services - Services to pick from, with the session lengths each one offers.
 * @property {string} whatsappUrl - WhatsApp link shown when the form cannot be used.
 * @property {string} phone - Phone number of the business, as shown to visitors.
 * @property {string} phoneHref - The `tel:` address of that number.
 * @property {string} privacyHref - Address of the privacy notice.
 */

/**
 * The contact form: inline translated errors, a loading state, and a dialog in the
 * visitor's language that confirms a sent message or shows a failure with a WhatsApp
 * link. Sending only happens through
 * JavaScript, so the visitor never leaves the site for a Web3Forms page.
 * @param {ContactFormProps} props - What the form needs.
 * @returns {import("react").JSX.Element} The form.
 */
export default function ContactForm({
  lang,
  web3formsKey,
  siteName,
  services,
  whatsappUrl,
  phone,
  phoneHref,
  privacyHref,
}) {
  const t = useTranslations(lang);
  const formRef = useRef(/** @type {HTMLFormElement | null} */ (null));
  const messageRef = useRef(/** @type {HTMLParagraphElement | null} */ (null));
  const submitRef = useRef(/** @type {HTMLButtonElement | null} */ (null));
  const started = useRef(false);
  const [values, setValues] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
    method: /** @type {"email" | "whatsapp" | "phone"} */ (DEFAULT_METHOD),
    service: "",
    duration: "",
    consent: false,
  });
  const [errors, setErrors] = useState(
    /** @type {Partial<Record<import("../utils/contactValidation.js").ContactField, string>>} */ ({}),
  );
  const [status, setStatus] = useState(
    /** @type {"idle" | "submitting" | "success" | "error" | "unavailable"} */ (
      "idle"
    ),
  );
  // The failure dialog closes while the failure stays under the form, so it has its own state.
  const [failureOpen, setFailureOpen] = useState(false);
  const [enhanced, setEnhanced] = useState(false);

  /** Reports once that the visitor started to fill the form. */
  const reportStart = useCallback(() => {
    if (started.current) return;
    started.current = true;
    track("form_start");
  }, []);

  useEffect(() => {
    // Runs once after the page loads in the browser: only there are the address query and
    // what the visitor already did with the form.
    const form = /** @type {HTMLFormElement} */ (formRef.current);
    const early = readEarlyValues(form);
    const touched = Boolean(
      early.name ||
      early.email ||
      early.phone ||
      early.message ||
      early.service ||
      early.consent ||
      early.method !== DEFAULT_METHOD,
    );
    // The focus event of a field focused before this moment never reached React.
    if (touched || form.contains(document.activeElement)) reportStart();

    // What is on the page wins, then the address, then the draft of an earlier visit to
    // this page in the same tab.
    const draft = readDraft();
    const slugs = services.map((s) => s.slug);
    const service =
      early.service ||
      getServiceFromSearch(window.location.search, slugs) ||
      (draft.service && slugs.includes(draft.service) ? draft.service : "");
    const draftMethod = METHODS.find((method) => method === draft.method);
    const method =
      early.method !== DEFAULT_METHOD
        ? early.method
        : (draftMethod ?? DEFAULT_METHOD);
    const options = services.find((s) => s.slug === service)?.durations ?? [];
    /* eslint-disable react-hooks/set-state-in-effect */
    setEnhanced(true);
    setValues((current) => ({
      ...current,
      ...early,
      name: early.name || draft.name || "",
      email: early.email || draft.email || "",
      phone: early.phone || draft.phone || "",
      message: early.message || draft.message || "",
      method,
      service,
      duration: keepDuration(options, current.duration || draft.duration || ""),
    }));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [services, reportStart]);

  useEffect(() => {
    // Not before the draft was read: the first render has the empty form.
    if (enhanced) saveDraft(values);
  }, [enhanced, values]);

  /**
   * Shows a send that failed: in the dialog first, and in the line under the form, which
   * stays after the dialog is closed.
   * @param {"error" | "unavailable"} kind - Whether the send failed or the form has no key.
   */
  const fail = (kind) => {
    setStatus(kind);
    setFailureOpen(true);
  };

  /**
   * Closes the failure dialog and takes the visitor back to the form. The send button was
   * disabled while sending, so the browser may have nowhere to give the focus back to.
   */
  const closeFailure = () => {
    setFailureOpen(false);
    submitRef.current?.focus();
    // The line can end below the screen: it has the WhatsApp link.
    messageRef.current?.scrollIntoView?.({ block: "nearest" });
  };

  /**
   * Updates one value and clears its error. The reply method decides which of email and
   * phone is required, so changing it clears the errors of both.
   * @param {string} field - The field name.
   * @param {string | boolean} value - The new value.
   */
  const update = (field, value) => {
    // What is being sent is what the visitor saw when pressing Send: a change made while
    // waiting would not be sent, and would be cleared with the rest.
    if (status === "submitting") return;
    if (field === "service") showServiceInAddress(String(value));
    setValues((current) => {
      const next = { ...current, [field]: value };
      if (field === "service") {
        const options =
          services.find((service) => service.slug === value)?.durations ?? [];
        next.duration = keepDuration(options, current.duration);
      }
      return next;
    });
    setErrors((current) => {
      const next = { ...current };
      delete next[/** @type {keyof typeof next} */ (field)];
      if (field === "method") {
        delete next.email;
        delete next.phone;
      }
      return next;
    });
  };

  /**
   * Validates, then sends the form to Web3Forms without leaving the page.
   * @param {import("react").SyntheticEvent<HTMLFormElement>} event - The submit event.
   */
  const handleSubmit = async (event) => {
    event.preventDefault();
    // Where the dialog is not modal (a browser without `showModal`) the form can be sent
    // with the failure still open: the new send starts clean.
    setFailureOpen(false);
    const result = validateContactForm(values, lang);
    setErrors(result.errors);
    if (!result.valid) {
      track("form_error", { type: "validation" });
      setStatus("idle");
      const first = FIELD_ORDER.find((field) => result.errors[field]);
      if (first) document.getElementById(first)?.focus();
      return;
    }
    if (!web3formsKey) {
      track("form_error", { type: "unavailable" });
      fail("unavailable");
      return;
    }

    const form = /** @type {HTMLFormElement} */ (event.currentTarget);
    const botcheck = /** @type {HTMLInputElement | null} */ (
      form.elements.namedItem("botcheck")
    );
    setStatus("submitting");
    track("form_submit");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: web3formsKey,
          subject: `${siteName}: ${values.name.trim()}`,
          from_name: siteName,
          name: values.name.trim(),
          // No empty email: Web3Forms uses the field as the address to reply to.
          ...(values.email.trim() && { email: values.email.trim() }),
          phone: normalizePhone(values.phone),
          message: values.message.trim(),
          contact_method: values.method,
          service: values.service,
          duration: values.duration ? `${values.duration} min` : "",
          botcheck: botcheck?.checked ?? false,
        }),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        track("form_success");
        clearDraft();
        setStatus("success");
        setValues((current) => ({
          ...current,
          name: "",
          email: "",
          phone: "",
          message: "",
          consent: false,
        }));
      } else {
        track("form_error", { type: "service" });
        fail("error");
      }
    } catch {
      track("form_error", {
        type: controller.signal.aborted ? "timeout" : "network",
      });
      fail("error");
    } finally {
      clearTimeout(timer);
    }
  };

  /**
   * Props that tie a field to its error message for screen readers.
   * @param {import("../utils/contactValidation.js").ContactField} field - The field name.
   * @param {string} [hintId] - The id of a hint shown under the field, if there is one.
   * @returns {{ "aria-invalid": boolean, "aria-describedby"?: string }} The accessibility attributes.
   */
  const aria = (field, hintId) => ({
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby":
      [errors[field] && `${field}-error`, hintId].filter(Boolean).join(" ") ||
      undefined,
  });

  /**
   * Shows the error of a field, if it has one.
   * @param {import("../utils/contactValidation.js").ContactField} field - The field name.
   * @returns {import("react").JSX.Element | null} The message.
   */
  const error = (field) =>
    errors[field] ? (
      <p id={`${field}-error`} className="cf__error" role="alert">
        {errors[field]}
      </p>
    ) : null;

  const durationOptions =
    services.find((service) => service.slug === values.service)?.durations ??
    [];
  const sending = status === "submitting";
  const failed = status === "error" || status === "unavailable";
  const failureText = t(
    status === "unavailable" ? "contact.unavailable" : "contact.failure",
  );
  const emailRequired = values.method === "email";
  const emailSuggestion = suggestEmail(values.email);

  return (
    <form
      ref={formRef}
      id="contact-form"
      className="cf"
      noValidate={enhanced}
      aria-busy={sending}
      onSubmit={handleSubmit}
      onFocus={reportStart}
    >
      <div className="cf__trap" aria-hidden="true">
        <input
          type="checkbox"
          name="botcheck"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="cf__field">
        <input
          type="text"
          id="name"
          name="name"
          placeholder=" "
          autoComplete="name"
          required
          value={values.name}
          readOnly={sending}
          onChange={(e) => update("name", e.target.value)}
          {...aria("name")}
        />
        <label htmlFor="name">{t("contact.name")}</label>
        {error("name")}
      </div>

      <div className="cf__field">
        <input
          type="email"
          id="email"
          name="email"
          placeholder=" "
          autoComplete="email"
          required={emailRequired}
          aria-required={emailRequired}
          value={values.email}
          readOnly={sending}
          onChange={(e) => update("email", e.target.value)}
          {...aria("email", emailSuggestion ? "email-hint" : undefined)}
        />
        <label htmlFor="email">
          {t(emailRequired ? "contact.email" : "contact.emailOptional")}
        </label>
        {error("email")}
        {emailSuggestion && (
          <p id="email-hint" className="cf__hint">
            <button
              type="button"
              onClick={() => {
                update("email", emailSuggestion);
                // The hint goes away with the fix: keep the focus in the form.
                document.getElementById("email")?.focus();
              }}
            >
              {t("contact.emailHint", { email: emailSuggestion })}
            </button>
          </p>
        )}
      </div>

      <div className="cf__field">
        <input
          type="tel"
          id="phone"
          name="phone"
          placeholder=" "
          autoComplete="tel"
          inputMode="tel"
          required={!emailRequired}
          aria-required={!emailRequired}
          value={values.phone}
          readOnly={sending}
          onChange={(e) => update("phone", e.target.value)}
          {...aria("phone")}
        />
        <label htmlFor="phone">
          {t(emailRequired ? "contact.phoneOptional" : "contact.phone")}
        </label>
        {error("phone")}
      </div>

      <div className="cf__field cf__field--select">
        <label htmlFor="service">{t("contact.service")}</label>
        <select
          id="service"
          name="service"
          value={values.service}
          onChange={(e) => update("service", e.target.value)}
        >
          <option value="">{t("contact.servicePlaceholder")}</option>
          {services.map((service) => (
            <option key={service.slug} value={service.slug}>
              {service.name}
            </option>
          ))}
        </select>
      </div>

      {durationOptions.length > 0 && (
        <div className="cf__field cf__field--select">
          <label htmlFor="duration">{t("contact.duration")}</label>
          <select
            id="duration"
            name="duration"
            value={values.duration}
            onChange={(e) => update("duration", e.target.value)}
          >
            <option value="">{t("contact.durationPlaceholder")}</option>
            {durationOptions.map((minutes) => (
              <option key={minutes} value={String(minutes)}>
                {t("contact.durationOption", { time: minutes })}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="cf__field">
        <textarea
          id="message"
          name="message"
          placeholder=" "
          rows={4}
          value={values.message}
          readOnly={sending}
          onChange={(e) => update("message", e.target.value)}
          {...aria("message", "message-hint")}
        />
        <label htmlFor="message">{t("contact.message")}</label>
        {/* Health details go by WhatsApp or in person, never through the form (REL-82). */}
        <p id="message-hint" className="cf__note">
          {t("contact.messageHint")}
        </p>
        {error("message")}
      </div>

      <div className="cf__field cf__field--select">
        <label htmlFor="contact-method">{t("contact.method")}</label>
        <select
          id="contact-method"
          name="contact_method"
          value={values.method}
          onChange={(e) => update("method", e.target.value)}
        >
          <option value="whatsapp">{t("contact.methodWhatsapp")}</option>
          <option value="phone">{t("contact.methodPhone")}</option>
          <option value="email">{t("contact.methodEmail")}</option>
        </select>
      </div>

      {/* The short notice the law asks for at the place where data is collected. */}
      <p className="cf__note cf__notice">
        {t("contact.shortNotice", { name: site.name, days: formCopyDays })}{" "}
        <a href={privacyHref} target="_blank" rel="noopener noreferrer">
          {t("contact.shortNoticeLink")}
        </a>
      </p>

      <div className="cf__consent-field">
        <div className="cf__consent">
          <input
            type="checkbox"
            id="consent"
            name="consent"
            required
            checked={values.consent}
            onChange={(e) => update("consent", e.target.checked)}
            {...aria("consent")}
          />
          <label htmlFor="consent">
            {t("contact.consentPrefix")}
            {/* In a new tab, so what was typed stays on this page. */}
            <a href={privacyHref} target="_blank" rel="noopener noreferrer">
              {t("contact.privacyLink")}
            </a>
          </label>
        </div>
        {error("consent")}
      </div>

      <button
        ref={submitRef}
        type="submit"
        className="cf__submit"
        disabled={sending || !enhanced}
      >
        {sending ? t("contact.sending") : t("contact.submit")}
      </button>

      {/* Part of the server HTML only: it goes away when the form comes to life. CSS shows
          it after a few seconds, for a script that is slow, blocked or turned off. */}
      {!enhanced && (
        <p className="cf__message cf__message--error cf__fallback">
          {t("contact.notLoaded")}
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
            {t("contact.whatsappCta")}
          </a>
          <a href={phoneHref}>{phone}</a>
        </p>
      )}

      <StatusDialog
        open={status === "success"}
        title={t("contact.successTitle")}
        message={t("contact.success")}
        closeLabel={t("contact.close")}
        onClose={() => setStatus("idle")}
      />

      <StatusDialog
        variant="error"
        open={failureOpen}
        title={t("contact.failureTitle")}
        message={failureText}
        action={{ href: whatsappUrl, label: t("contact.whatsappCta") }}
        closeLabel={t("contact.close")}
        onClose={closeFailure}
      />

      {/* Not a live region: the dialog already announced the failure, and this line is
          what stays of it once the dialog is closed. */}
      <div className="cf__status">
        {failed && (
          <p ref={messageRef} className="cf__message cf__message--error">
            {failureText}
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              {t("contact.whatsappCta")}
            </a>
          </p>
        )}
      </div>
    </form>
  );
}
