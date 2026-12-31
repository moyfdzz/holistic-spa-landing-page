/**
 * Frequently asked questions, in both languages. The owner reviews the answers.
 * @module data/faq
 */
import { site } from "../config/site.js";
import { useTranslations } from "../i18n/utils.js";
import { coverageText } from "../utils/coverage.js";

/**
 * @typedef {object} FaqText
 * @property {string} question - The question.
 * @property {string} answer - The answer, in plain text.
 */

/**
 * @typedef {object} FaqItem
 * @property {string} id - Stable id, used in the page anchor.
 * @property {{ es: FaqText, en: FaqText }} text - The question and answer per language.
 */

const therapist = site.therapist.name;
const elsewhere = {
  es: useTranslations("es")("coverage.elsewhere"),
  en: useTranslations("en")("coverage.elsewhere"),
};

// Charges (some zones, a cancellation without rescheduling) are said in words, never as an
// amount, and the client is told the total before confirming (owner, 2026-12-22, REL-81).
// Every fact here is one the business owner confirmed in REL-53.
/** @type {FaqItem[]} */
export const faq = [
  {
    id: "types",
    text: {
      es: {
        question: "¿Qué tipos de masajes ofrecen en la comodidad de mi hogar?",
        answer:
          "Ofrecemos masaje relajante, descontracturante, linfático, Shiatsu, deportivo y prenatal; masaje craneofacial y reflexología de pies y manos; y dos faciales: de limpieza profunda e hidratante. Todos se realizan en tu hogar. Puedes ver cada uno en la sección de servicios.",
      },
      en: {
        question:
          "What types of massage do you offer in the comfort of my home?",
        answer:
          "We offer relaxing, deep-tissue, lymphatic drainage, Shiatsu, sports and prenatal massage; craniofacial massage and foot and hand reflexology; and two facials: deep-cleansing and moisturizing. All are done at your home. You can see each one in the services section.",
      },
    },
  },
  {
    id: "price",
    text: {
      es: {
        question: "¿Cuánto cuesta un masaje a domicilio?",
        answer:
          "El precio depende del servicio, de la duración y de la zona. Escríbenos por WhatsApp con lo que buscas y dónde vives, y te decimos el total antes de confirmar tu cita.",
      },
      en: {
        question: "How much does an at-home massage cost?",
        answer:
          "The price depends on the service, its length and your area. Message us on WhatsApp with what you are looking for and where you live, and we will tell you the total before you confirm your appointment.",
      },
    },
  },
  {
    id: "area",
    text: {
      es: {
        question: "¿Qué tan lejos viajan para brindar el servicio a domicilio?",
        answer: `Vamos a ${coverageText("es")} ${elsewhere.es}`,
      },
      en: {
        question: "How far do you travel to provide the at-home service?",
        answer: `We go to ${coverageText("en")} ${elsewhere.en}`,
      },
    },
  },
  {
    id: "booking",
    text: {
      es: {
        question: "¿Cómo puedo reservar una cita para un masaje a domicilio?",
        answer:
          "Puedes reservar tu cita llamándonos, enviándonos un mensaje a través de nuestra página web o por WhatsApp, o por cualquiera de nuestras redes sociales en la parte de abajo. Reserva con al menos 3 horas de anticipación.",
      },
      en: {
        question: "How can I book an at-home massage?",
        answer:
          "You can book by calling us, sending us a message through our website or on WhatsApp, or through any of our social networks below. Please book at least 3 hours ahead.",
      },
    },
  },
  {
    id: "changes",
    text: {
      es: {
        question: "¿Puedo cambiar o cancelar mi cita?",
        answer:
          "Sí. Puedes cambiar la fecha o la hora avisándonos por WhatsApp con al menos 3 horas de anticipación. Solo hay un cargo si cancelas sin reagendar y más adelante vuelves a reservar; te lo decimos antes de confirmar la nueva cita.",
      },
      en: {
        question: "Can I reschedule or cancel my appointment?",
        answer:
          "Yes. You can change the date or the time by letting us know on WhatsApp at least 3 hours before. There is a charge only if you cancel without rescheduling and book again later; we tell you about it before you confirm the new appointment.",
      },
    },
  },
  {
    id: "payment",
    text: {
      es: {
        question: "¿Cómo y cuándo se paga?",
        answer:
          "Aceptamos tarjeta, efectivo y transferencia. No pedimos anticipo: pagas a más tardar en tu domicilio, antes de comenzar el masaje.",
      },
      en: {
        question: "How and when do I pay?",
        answer:
          "We accept card, cash and bank transfer. We do not ask for a deposit: you pay at the latest at your home, before the massage starts.",
      },
    },
  },
  {
    id: "preparation",
    text: {
      es: {
        question:
          "¿Necesito tener alguna preparación especial antes de recibir el masaje en casa?",
        answer:
          "No. La terapeuta lleva la camilla, las sábanas, la toalla y todo lo necesario para el masaje. Tú solo necesitas un espacio amplio para la camilla, de aproximadamente 1.9 m × 70 cm.",
      },
      en: {
        question:
          "Do I need any special preparation before getting a massage at home?",
        answer:
          "No. The therapist brings the table, the sheets, the towel and everything else needed for the massage. You only need a roomy space for the table, about 1.9 m × 70 cm.",
      },
    },
  },
  {
    id: "duration",
    text: {
      es: {
        question: "¿Cuánto dura una sesión?",
        answer:
          "Depende del servicio: los masajes se pueden elegir de 60, 90 o 120 minutos, los faciales duran 60 minutos y el masaje craneofacial y la reflexología de pies y manos, 15 o 30 minutos. Puedes ver las opciones de cada uno en la sección de servicios.",
      },
      en: {
        question: "How long does a session last?",
        answer:
          "It depends on the service: massages can be booked for 60, 90 or 120 minutes, facials last 60 minutes, and the craniofacial massage and the foot and hand reflexology last 15 or 30 minutes. You can see the options for each one in the services section.",
      },
    },
  },
  {
    id: "safety",
    text: {
      es: {
        question: "¿Es seguro recibir un masaje en casa?",
        answer: `Sí. Siempre te atiende la misma persona: ${therapist}, quien da masajes a domicilio desde ${site.foundedYear}. Confirmamos la cita contigo antes de ir, así sabes de antemano quién llega a tu casa. Ella lleva la camilla, las sábanas y la toalla; tú solo necesitas un espacio de aproximadamente 1.9 m × 70 cm. Ofrecemos únicamente masajes profesionales.`,
      },
      en: {
        question: "Is it safe to get a massage at home?",
        answer: `Yes. The same person always attends you: ${therapist}, who has given at-home massages since ${site.foundedYear}. We confirm the appointment with you before coming, so you know in advance who arrives at your home. She brings the table, the sheets and the towel; you only need a space of about 1.9 m × 70 cm. We offer professional massage only.`,
      },
    },
  },
  {
    id: "professional",
    text: {
      es: {
        question: "¿Ofrecen masajes eróticos o servicios sexuales?",
        answer:
          "No. Ofrecemos únicamente masajes profesionales con fines terapéuticos y de relajación. No realizamos masajes eróticos ni con contenido sexual, y cualquier solicitud de ese tipo da por terminada la cita de inmediato.",
      },
      en: {
        question: "Do you offer erotic or sexual services?",
        answer:
          "No. We offer professional massage for therapeutic and relaxation purposes only. We do not provide erotic or sexual services, and any such request ends the appointment immediately.",
      },
    },
  },
];
