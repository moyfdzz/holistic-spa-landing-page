/**
 * The body the tracker sends to `/api/collect`, and what is stored per event.
 * The event names are listed in docs/analytics.md.
 * @module server/analytics/events
 */
import { z } from "zod";

/** Every event name the collector accepts. Anything else is rejected. */
export const eventTypes = /** @type {const} */ ([
  "page_view",
  "engagement",
  "section_view",
  "contact_view",
  "form_start",
  "form_submit",
  "form_success",
  "form_error",
  "whatsapp_click",
  "phone_click",
  "email_click",
  "social_click",
  "language_switch",
  "service_card_view",
  "faq_open",
  "web_vital",
]);

const short = (/** @type {number} */ max) => z.string().max(max);

/**
 * Most seconds of active time one `engagement` event can report: one day. The tracker sends at
 * most an hour; the daily job adds these values into `integer` columns, so they must be bounded.
 */
export const MAX_ENGAGED_SECONDS = 86400;

/** Most milliseconds a speed measure (`lcp`, `inp`, `fcp`, `ttfb`) can report: ten minutes. */
export const MAX_VITAL_MS = 600000;

/** Largest layout shift score (`cls`) accepted. Real scores are far below it. */
export const MAX_CLS = 100;

/** Largest value of a numeric prop that has no rule of its own. */
export const MAX_PROP_NUMBER = 1000000;

/** The values the `scroll` prop of `engagement` can have. */
export const scrollSteps = /** @type {const} */ ([0, 25, 50, 75, 100]);

const atMost = (/** @type {number} */ max) => (/** @type {number} */ value) =>
  value <= max;

/**
 * The rule of each numeric prop that has one, by event type and prop name. Every numeric prop
 * must also be from 0 to `MAX_PROP_NUMBER`, whatever the event.
 * @type {Record<string, Record<string, (value: number) => boolean>>}
 */
const numberRules = {
  engagement: {
    seconds: atMost(MAX_ENGAGED_SECONDS),
    scroll: (value) => scrollSteps.includes(/** @type {never} */ (value)),
  },
  web_vital: {
    lcp: atMost(MAX_VITAL_MS),
    inp: atMost(MAX_VITAL_MS),
    fcp: atMost(MAX_VITAL_MS),
    ttfb: atMost(MAX_VITAL_MS),
    cls: atMost(MAX_CLS),
  },
};

/** Schema of the request body. Unknown keys are dropped. */
export const collectBodySchema = z
  .object({
    type: z.enum(eventTypes),
    path: short(200).startsWith("/"),
    locale: z.enum(["es", "en"]),
    referrer: short(300).optional(),
    utmSource: short(80).optional(),
    utmMedium: short(80).optional(),
    utmCampaign: short(80).optional(),
    screenWidth: z.number().int().min(0).max(10000).optional(),
    props: z
      .record(
        short(40),
        z.union([
          short(100),
          z.number().min(0).max(MAX_PROP_NUMBER),
          z.boolean(),
        ]),
      )
      .refine((value) => Object.keys(value).length <= 8, "too many props")
      .optional(),
  })
  .superRefine((body, context) => {
    const rules = numberRules[body.type];
    if (!rules) return;
    for (const [name, value] of Object.entries(body.props ?? {})) {
      // `Object.hasOwn`, so a prop named like a built-in (`constructor`) finds no rule.
      if (typeof value !== "number" || !Object.hasOwn(rules, name)) continue;
      if (!rules[name](value))
        context.addIssue({
          code: "custom",
          path: ["props", name],
          message: "out of range",
        });
    }
  });

/** @typedef {z.infer<typeof collectBodySchema>} CollectBody */

/**
 * Buckets a screen width so the exact size is not stored.
 * @param {number | undefined} width - Width in CSS pixels.
 * @returns {"small" | "medium" | "large" | "unknown"} The bucket.
 */
export function screenBucket(width) {
  if (width === undefined) return "unknown";
  if (width < 600) return "small";
  if (width < 1024) return "medium";
  return "large";
}
