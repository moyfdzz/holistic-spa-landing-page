/**
 * Keeps what the visitor typed in the contact form while the tab stays open, so a reload,
 * a change of language or a visit to the privacy notice does not lose it. It lives in
 * `sessionStorage`: it never leaves the browser and goes away with the tab. The consent box
 * is never kept: accepting the privacy notice has to be done again each time.
 * @module utils/contactDraft
 */

const STORAGE_KEY = "contact-draft";

/** The fields a draft holds. All of them are text. */
const DRAFT_FIELDS = /** @type {const} */ ([
  "name",
  "email",
  "phone",
  "message",
  "method",
  "service",
  "duration",
]);

/** A draft is worth keeping only when one of these has text. */
const TYPED_FIELDS = /** @type {const} */ ([
  "name",
  "email",
  "phone",
  "message",
]);

/** Longest text kept for one field: more than the form accepts, far less than the quota. */
const MAX_LENGTH = 5000;

/**
 * @typedef {Partial<Record<(typeof DRAFT_FIELDS)[number], string>>} ContactDraft
 */

/**
 * Finds the storage of the tab. Reading the property itself throws when storage is blocked.
 * @returns {Storage | null} The storage, or null when there is none.
 */
function sessionStore() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Reads the saved draft.
 * @param {Storage | null} [storage] - Where the draft is kept.
 * @returns {ContactDraft} The saved fields. Empty when nothing is saved or it cannot be read.
 */
export function readDraft(storage = sessionStore()) {
  /** @type {ContactDraft} */
  const draft = {};
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? "null");
    if (typeof saved !== "object" || saved === null) return draft;
    for (const field of DRAFT_FIELDS) {
      const value = /** @type {Record<string, unknown>} */ (saved)[field];
      if (typeof value === "string") draft[field] = value.slice(0, MAX_LENGTH);
    }
  } catch {
    // Blocked storage or text that is not ours: start with an empty form.
  }
  return draft;
}

/**
 * Saves the draft, or removes it when the visitor has typed nothing.
 * @param {Record<string, unknown>} values - The values of the form. Only the draft fields are kept.
 * @param {Storage | null} [storage] - Where the draft is kept.
 * @returns {void}
 */
export function saveDraft(values, storage = sessionStore()) {
  /** @type {ContactDraft} */
  const draft = {};
  for (const field of DRAFT_FIELDS) {
    const value = values[field];
    if (typeof value === "string") draft[field] = value.slice(0, MAX_LENGTH);
  }
  try {
    if (TYPED_FIELDS.some((field) => draft[field])) {
      storage?.setItem(STORAGE_KEY, JSON.stringify(draft));
    } else {
      storage?.removeItem(STORAGE_KEY);
    }
  } catch {
    // Blocked or full storage: the form still works, it just is not remembered.
  }
}

/**
 * Removes the draft, once the message was sent.
 * @param {Storage | null} [storage] - Where the draft is kept.
 * @returns {void}
 */
export function clearDraft(storage = sessionStore()) {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to remove when storage is blocked.
  }
}
