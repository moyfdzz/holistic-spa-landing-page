import { useEffect, useRef } from "react";
import "./StatusDialog.css";

/**
 * @typedef {object} StatusDialogProps
 * @property {boolean} open - Whether the dialog is shown.
 * @property {"success" | "error"} [variant] - What happened: a sent message (the default) or a failure.
 * @property {string} title - Heading, already translated.
 * @property {string} message - Body text, already translated.
 * @property {{ href: string, label: string }} [action] - A main link above the close button, opened in a new tab.
 * @property {string} closeLabel - Text of the close button, already translated.
 * @property {() => void} onClose - Called when the visitor closes the dialog.
 */

const ICONS = {
  success: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  error: (
    <>
      <path d="M12 3.5 2.5 20h19L12 3.5z" />
      <path d="M12 10v4.5" />
      <path d="M12 17.25v.01" />
    </>
  ),
};

/**
 * What the form says after a send, in a dialog built on the native `<dialog>` element,
 * which traps the focus, closes with Escape and gives the focus back to the form when it
 * closes. On phones it slides up from the bottom; on larger screens it is a centred card.
 * @param {StatusDialogProps} props - What to show and how to close it.
 * @returns {import("react").JSX.Element} The dialog.
 */
export default function StatusDialog({
  open,
  variant = "success",
  title,
  message,
  action,
  closeLabel,
  onClose,
}) {
  const ref = useRef(/** @type {HTMLDialogElement | null} */ (null));

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else {
        // An old browser shows it in the page, not over it: take the visitor there, as
        // `showModal` does by itself.
        dialog.setAttribute("open", "");
        /** @type {HTMLElement | null} */ (
          dialog.querySelector("a, button")
        )?.focus();
        dialog.scrollIntoView?.({ block: "nearest" });
      }
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [open]);

  /** Closes the dialog; browsers without `close()` get the attribute removed. */
  const close = () => {
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close();
    else {
      dialog.removeAttribute("open");
      onClose();
    }
  };

  return (
    // The backdrop click is a mouse shortcut only: Escape and the button close it too.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <dialog
      ref={ref}
      className={`sd sd--${variant}`}
      // A failure interrupts the visitor: a screen reader reads its text when it opens.
      role={variant === "error" ? "alertdialog" : undefined}
      aria-labelledby={`sd-${variant}-title`}
      aria-describedby={`sd-${variant}-message`}
      onClose={onClose}
      onClick={(event) => {
        // A click on the dark backdrop lands on the dialog element itself.
        if (event.target === event.currentTarget) close();
      }}
    >
      {/* Only while open, so a closed dialog leaves no second copy of its text in the page. */}
      {open && (
        <div className="sd__body">
          <span className="sd__icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={variant === "error" ? 2 : 2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {ICONS[variant]}
            </svg>
          </span>
          <h2 id={`sd-${variant}-title`} className="sd__title">
            {title}
          </h2>
          <p id={`sd-${variant}-message`} className="sd__message">
            {message}
          </p>
          <div className="sd__actions">
            {action && (
              <a
                className="sd__button"
                href={action.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {action.label}
              </a>
            )}
            <button
              type="button"
              className={
                action ? "sd__button sd__button--secondary" : "sd__button"
              }
              onClick={close}
            >
              {closeLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
