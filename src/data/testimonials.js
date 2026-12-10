/**
 * Client testimonials: the business's public Google Maps reviews.
 *
 * Only add REAL reviews, copied as the client wrote them (the translation is
 * the only change). The owner decided on 2026-12-10 that public Google reviews
 * can be shown without asking each client, with the author reduced to the
 * initial of the first name (for example "S."): never a full name or a photo.
 * The reviews show in the order of this list. While the list is empty, the
 * whole section is hidden.
 * @module data/testimonials
 */

/**
 * @typedef {object} Testimonial
 * @property {string} id - Stable id.
 * @property {string} author - Initial of the first name, for example `S.`.
 * @property {number} rating - Whole number of stars, from 1 to 5.
 * @property {string} [serviceSlug] - Slug of the service the client received, from `src/data/services.js`.
 * @property {"es" | "en"} originalLang - Language the client wrote in.
 * @property {{ es: string, en: string }} quote - The review in both languages (the original and its translation).
 */

/** @type {Testimonial[]} */
export const testimonials = [
  {
    id: "google-1",
    author: "S.",
    rating: 5,
    originalLang: "es",
    quote: {
      es: "Me encanta cómo trabaja Rocío. Llevo aproximadamente un año tomando masajes con ella y siempre ha sido una experiencia increíble. Viene a mi domicilio una o dos veces al mes y siempre es súper puntual, atenta y profesional. Me encanta cómo hace los masajes, siempre logra deshacer todos los nudos y tensiones que traigo y salgo súper relajada. También le pido regularmente drenaje linfático y lo hace increíble. Estoy feliz con su trabajo y la recomiendo muchísimo.",
      en: "I love the way Rocío works. I have been getting massages from her for about a year, and it has always been an amazing experience. She comes to my home once or twice a month and is always very punctual, attentive and professional. I love how she gives massages: she always manages to undo all the knots and tension I carry, and I come out completely relaxed. I also regularly ask her for lymphatic drainage, and she does it wonderfully. I am happy with her work and recommend her very highly.",
    },
  },
  {
    id: "google-2",
    author: "K.",
    rating: 5,
    serviceSlug: "relajante",
    originalLang: "es",
    quote: {
      es: "Muy bien servicio! Sin duda volvería a tomar un masaje relajante nuevamente. Gracias por tanto profesionalismo.",
      en: "Very good service! I would definitely get a relaxing massage again. Thank you for being so professional.",
    },
  },
  {
    id: "google-3",
    author: "C.",
    rating: 5,
    originalLang: "es",
    quote: {
      es: "Muy recomendable excelente servicio",
      en: "Highly recommended, excellent service",
    },
  },
  {
    id: "google-4",
    author: "F.",
    rating: 5,
    originalLang: "es",
    quote: {
      es: "La verdad tengo excelente experiencia con Rocío tiene más de un año viniendo a los masajes a domicilio para mi y mi esposo, el nivel de relajación es impresionante y cuando tenemos mucho estrés y se forman nudos es especialista en deshacerlos y al día siguiente te sientes como nueva. Es demasiado profesional! La recomiendo ampliamente !!!y a un excelente precio que no los sitios de masaje ofrece con la comodidad de tu domicilio",
      en: "Honestly, I have had an excellent experience with Rocío. For more than a year she has been coming to our home to give massages to my husband and me. The level of relaxation is impressive, and when we are very stressed and knots form, she is an expert at undoing them; the next day you feel like new. She is so professional! I highly recommend her!!! And at an excellent price that massage places don't offer, with the comfort of your own home.",
    },
  },
  {
    id: "google-5",
    author: "D.",
    rating: 5,
    originalLang: "es",
    quote: {
      es: "Muy amable el personal que atiende. Siempre con profesionalismo y una buena actitud. Muy recomendado si lo que buscas es un masaje relajante y bueno para la salud.",
      en: "The staff are very kind. Always professional and with a good attitude. Highly recommended if you are looking for a relaxing massage that is good for your health.",
    },
  },
];

/** Longest text, in characters, that the cards show large, as a pull quote. */
export const SHORT_QUOTE_MAX = 120;

/**
 * Tells whether a review is short enough to show in large type, so a one-line review fills its
 * card instead of leaving it empty.
 * @param {string} text - The review text in the page language.
 * @returns {boolean} True for a short review.
 */
export function isShortQuote(text) {
  return text.trim().length <= SHORT_QUOTE_MAX;
}

/**
 * Checks a testimonial and describes what is wrong with it.
 * @param {Testimonial} item - The testimonial to check.
 * @returns {string[]} A list of problems. Empty when the testimonial is fine.
 */
export function validateTestimonial(item) {
  const problems = [];
  if (!/^[A-ZÁÉÍÓÚÑ]\.$/u.test(item.author)) {
    problems.push("author must be the initial of the first name, like S.");
  }
  if (!Number.isInteger(item.rating) || item.rating < 1 || item.rating > 5) {
    problems.push("rating must be a whole number from 1 to 5");
  }
  if (item.originalLang !== "es" && item.originalLang !== "en") {
    problems.push('originalLang must be "es" or "en"');
  }
  const { es, en } = item.quote ?? {};
  if (
    typeof es !== "string" ||
    typeof en !== "string" ||
    !es.trim() ||
    !en.trim()
  ) {
    problems.push("quote needs a Spanish and an English text");
  }
  return problems;
}
