/**
 * How long personal data is kept. The privacy notice and the short notice next to the contact
 * form read these, so both always say the same number. Each one is a promise to the client:
 * change it only when the owner changed what the business really does (REL-82).
 * @module data/retention
 */

/**
 * Days that Web3Forms keeps a copy of each form message. The owner sets it in the Web3Forms
 * panel, in the settings of the form; this number must match that setting.
 */
export const formCopyDays = 7;

/**
 * Months that the business keeps a client's data (contact, home address, appointments, payment
 * receipts) after the last appointment or, with no appointment, after the last message.
 */
export const clientDataMonths = 12;
