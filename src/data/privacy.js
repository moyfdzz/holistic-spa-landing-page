/**
 * Text of the privacy notice (Aviso de Privacidad), in both languages.
 * The Spanish version prevails. The owner should have it reviewed, ideally by a legal advisor.
 * @module data/privacy
 */
import { site } from "../config/site.js";
import { placeName } from "../utils/coverage.js";
import { clientDataMonths, formCopyDays } from "./retention.js";

/** Date of the last change, as `YYYY-MM-DD`. Update it whenever the text changes. */
export const privacyUpdated = "2026-12-30";

/** Address that turns the statistics off for the browser that opens it. */
const optOutAddress = `${site.url}/?notrack`;

/**
 * @typedef {object} PrivacySection
 * @property {string} id - Anchor id of the section.
 * @property {string} heading - Section title.
 * @property {string[]} paragraphs - Paragraphs of text.
 * @property {string[]} [items] - Optional bullet list shown after the paragraphs.
 * @property {string[]} [closing] - Optional paragraphs shown after the bullet list.
 */

/**
 * @typedef {object} PrivacyText
 * @property {string} title - Page title.
 * @property {string} intro - Opening paragraph.
 * @property {PrivacySection[]} sections - The sections of the notice.
 */

/** @type {{ es: PrivacyText, en: PrivacyText }} */
export const privacy = {
  es: {
    title: "Aviso de Privacidad",
    intro: `${site.name} (en adelante, "el Responsable") respeta tu privacidad y protege tus datos personales conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares. Este aviso explica qué datos recabamos, para qué los usamos, cuánto tiempo los conservamos y cómo puedes ejercer tus derechos.`,
    sections: [
      {
        id: "responsable",
        heading: "1. Responsable del tratamiento",
        paragraphs: [
          `El responsable de tus datos personales es ${site.name}, un servicio de masajes y faciales a domicilio en ${site.area}.`,
          `Para cualquier asunto de privacidad puedes escribirnos por WhatsApp o llamarnos al ${site.phone}, o usar el formulario de contacto de este sitio.`,
        ],
      },
      {
        id: "datos",
        heading: "2. Datos personales que recabamos",
        paragraphs: [
          "Según cómo nos contactes y si agendas una cita, podemos recabar:",
        ],
        items: [
          "Nombre.",
          "Correo electrónico y/o número de teléfono, según el medio de contacto que prefieras.",
          "Servicio de interés, el mensaje que decidas escribirnos y tu medio de contacto preferido.",
          "Si agendas una cita: el domicilio donde recibirás el servicio, y la fecha, la hora y el servicio de tu cita.",
          "Si pagas por transferencia: el comprobante de pago, que muestra el nombre de quien paga. Nunca pedimos ni guardamos datos de tarjetas.",
        ],
        closing: [
          "El domicilio, los datos de la cita y los del pago nos los das por WhatsApp o por teléfono. El formulario del sitio no los pide.",
        ],
      },
      {
        id: "sensibles",
        heading: "3. Datos de salud (datos sensibles)",
        paragraphs: [
          "El formulario del sitio no pide datos de salud, y te pedimos no escribirlos en él. Lo único que puede indicar algo de tu salud es el servicio que elijas (por ejemplo, masaje prenatal), que es opcional. Si estás embarazada, tienes una lesión o alguna condición de salud que debamos conocer, cuéntanoslo por WhatsApp o en persona antes de tu masaje.",
          "Compartir esa información es opcional y es decisión tuya. La usamos únicamente para adaptar el masaje y evitar hacerte daño. No la compartimos con nadie y no se guarda en este sitio web. Al compartirla, nos das tu consentimiento expreso para ese fin.",
        ],
      },
      {
        id: "finalidades",
        heading: "4. Para qué usamos tus datos",
        paragraphs: [
          "Usamos tus datos únicamente para las siguientes finalidades:",
        ],
        items: [
          "Responder tus preguntas y solicitudes de información.",
          "Cotizar y agendar tu servicio a domicilio.",
          "Llegar a tu domicilio y darte el servicio.",
          "Confirmar tu pago.",
          "Dar seguimiento a tu cita y a tu servicio.",
        ],
      },
      {
        id: "conservacion",
        heading: "5. Cuánto tiempo conservamos tus datos",
        paragraphs: ["Conservamos cada tipo de dato solo el tiempo necesario:"],
        items: [
          `Nombre, datos de contacto, domicilio, datos de la cita y comprobantes de pago, incluidas las conversaciones de WhatsApp y los correos donde nos los diste: mientras seas cliente y hasta ${clientDataMonths} meses después de tu última cita o, si no agendaste, de tu último mensaje.`,
          `Mensajes del formulario de contacto: además de llegarnos por correo, Web3Forms guarda una copia de cada mensaje durante ${formCopyDays} días y después la borra.`,
          "Estadísticas anónimas del sitio: los eventos individuales, un máximo de 13 meses; después solo guardamos totales.",
        ],
        closing: [
          "Pasado ese plazo borramos los datos, salvo que una ley nos obligue a conservarlos más tiempo. Puedes pedirnos que los borremos antes (sección 7).",
        ],
      },
      {
        id: "terceros",
        heading: "6. Con quién se procesan tus datos",
        paragraphs: [
          "No vendemos tus datos ni los compartimos con terceros para sus propios fines. Para operar este sitio utilizamos proveedores que procesan información por nuestra cuenta:",
        ],
        items: [
          `Web3Forms: recibe y nos entrega los mensajes enviados por el formulario de contacto, y guarda una copia de cada uno durante ${formCopyDays} días. Puede registrar también la dirección IP y el navegador desde los que se envió el mensaje. Usa servidores fuera de México.`,
          "Cloudflare: aloja este sitio web, gestiona su dominio y reenvía el correo del negocio. Para mostrarte el sitio y protegerlo de ataques, procesa tu dirección IP.",
          "Neon: aloja la base de datos donde se guardan las estadísticas anónimas del sitio.",
          "WhatsApp (Meta): si nos escribes por WhatsApp, la conversación se rige también por el aviso de privacidad de esa plataforma.",
        ],
      },
      {
        id: "arco",
        heading: "7. Tus derechos (ARCO) y cómo revocar tu consentimiento",
        paragraphs: [
          "Tienes derecho a acceder a tus datos, rectificarlos si son inexactos, cancelarlos u oponerte a su uso (derechos ARCO), así como a revocar tu consentimiento en cualquier momento.",
          `Para ejercerlos, envíanos tu solicitud por WhatsApp o por el formulario de contacto, o llámanos al ${site.phone}, indicando tu nombre, un medio para responderte y qué derecho quieres ejercer.`,
          "Te responderemos en un máximo de 20 días hábiles desde que recibamos tu solicitud y, si procede, la haremos efectiva dentro de los 15 días hábiles siguientes a nuestra respuesta, como establece la ley.",
        ],
      },
      {
        id: "menores",
        heading: "8. Menores de edad",
        paragraphs: [
          "Nuestros servicios son para personas mayores de edad. Atendemos a menores únicamente con su madre, padre o tutor presente, quien hace la reserva y nos da los datos.",
          "No recabamos a sabiendas datos de menores por el formulario. Si crees que un menor nos envió sus datos, avísanos y los borraremos.",
        ],
      },
      {
        id: "cookies",
        heading: "9. Cookies y tecnologías de rastreo",
        paragraphs: [
          "Este sitio no usa cookies de publicidad ni de seguimiento. Solo guarda en tu navegador tu preferencia de idioma, para recordar si prefieres español o inglés, y lo que escribes en el formulario de contacto mientras la pestaña sigue abierta, para que no lo pierdas si recargas la página o cambias de idioma. Ese borrador no sale de tu navegador y se borra al enviar el mensaje o al cerrar la pestaña.",
          "Si pides que no midamos tus visitas (sección 10), esa elección también se guarda en tu navegador. Si en el futuro agregamos cookies, actualizaremos este aviso y te pediremos tu consentimiento cuando sea necesario.",
        ],
      },
      {
        id: "estadisticas",
        heading: "10. Estadísticas anónimas del sitio",
        paragraphs: [
          "Para saber cuántas personas visitan el sitio y qué les interesa, medimos su uso con una herramienta propia, sin cookies y sin guardar tu dirección IP. Medimos lo siguiente:",
        ],
        items: [
          "Las páginas que visitas, el idioma, el tiempo que pasas en ellas y hasta dónde bajas.",
          "Qué tan rápido carga y responde el sitio en tu dispositivo (tiempos de carga, sin ningún dato tuyo), para detectar y corregir problemas.",
          "De dónde llegaste (por ejemplo Google, Google Maps, Instagram o Facebook) y el enlace por el que entraste.",
          "Tu ubicación aproximada (país, estado y ciudad) y el tipo de dispositivo, navegador y sistema operativo, solo en categorías.",
          "Si haces clic en WhatsApp, teléfono, correo o redes sociales, y si empiezas o envías el formulario, pero nunca lo que escribes en él.",
        ],
        closing: [
          "No guardamos tu dirección IP en nuestras estadísticas ni en los registros del sitio, ni tu nombre ni nada que permita identificarte. Cloudflare, que aloja el sitio, procesa tu dirección IP para mostrarte la página y protegerlo de ataques. Para contar visitas usamos un código que se calcula con un valor secreto que cambia cada día y se borra, por lo que no podemos reconocerte de un día a otro.",
          "Respetamos la señal «No rastrear» y el Control Global de Privacidad de tu navegador: si están activados, no medimos tu visita. Conservamos los eventos individuales un máximo de 13 meses y después solo guardamos totales.",
          `También puedes pedir tú mismo que no midamos tus visitas. Abre una vez esta dirección en tu navegador: ${optOutAddress}`,
          `Para volver a permitirlo, abre esta otra: ${optOutAddress}=0`,
        ],
      },
      {
        id: "cambios",
        heading: "11. Cambios a este aviso",
        paragraphs: [
          "Si este aviso cambia, publicaremos la versión actualizada en esta misma página y modificaremos la fecha de última actualización.",
        ],
      },
    ],
  },
  en: {
    title: "Privacy Notice",
    intro: `${site.name} ("the Controller") respects your privacy and protects your personal data in line with the Mexican Federal Law on Protection of Personal Data Held by Private Parties. This notice explains what data we collect, what we use it for, how long we keep it and how you can exercise your rights. This English version is for information only; the Spanish version (Aviso de Privacidad) prevails.`,
    sections: [
      {
        id: "responsable",
        heading: "1. Who is responsible",
        paragraphs: [
          `The controller of your personal data is ${site.name}, an at-home massage and facial service in ${placeName(site.area, "en")}.`,
          `For any privacy matter you can message us on WhatsApp or call ${site.phone}, or use the contact form on this site.`,
        ],
      },
      {
        id: "datos",
        heading: "2. Personal data we collect",
        paragraphs: [
          "Depending on how you contact us and whether you book an appointment, we may collect:",
        ],
        items: [
          "Your name.",
          "Your email and/or phone number, depending on how you prefer to be contacted.",
          "The service you are interested in, the message you choose to write to us and your preferred way to be contacted.",
          "If you book an appointment: the home address where you will receive the service, and the date, time and service of your appointment.",
          "If you pay by bank transfer: the payment receipt, which shows the name of the person who pays. We never ask for or keep card details.",
        ],
        closing: [
          "You give us the address, the appointment details and the payment details on WhatsApp or by phone. The website form does not ask for them.",
        ],
      },
      {
        id: "sensibles",
        heading: "3. Health data (sensitive data)",
        paragraphs: [
          "The website form does not ask for health data, and we ask you not to write it there. The only thing that can say something about your health is the service you choose (for example, prenatal massage), which is optional. If you are pregnant, have an injury or a health condition we should know about, tell us on WhatsApp or in person before your massage.",
          "Sharing that information is optional and your own choice. We use it only to adapt the massage and avoid harming you. We do not share it with anyone and it is not stored on this website. By sharing it, you give your express consent for that purpose.",
        ],
      },
      {
        id: "finalidades",
        heading: "4. What we use your data for",
        paragraphs: ["We use your data only for these purposes:"],
        items: [
          "To answer your questions and requests for information.",
          "To quote and schedule your at-home service.",
          "To get to your home and give you the service.",
          "To confirm your payment.",
          "To follow up on your appointment and service.",
        ],
      },
      {
        id: "conservacion",
        heading: "5. How long we keep your data",
        paragraphs: ["We keep each kind of data only as long as needed:"],
        items: [
          `Name, contact details, home address, appointment details and payment receipts, including the WhatsApp conversations and emails where you gave them to us: while you are a client and up to ${clientDataMonths} months after your last appointment or, if you did not book, after your last message.`,
          `Contact form messages: besides reaching us by email, Web3Forms keeps a copy of each message for ${formCopyDays} days and then deletes it.`,
          "Anonymous site statistics: individual events for 13 months at most; after that we only keep totals.",
        ],
        closing: [
          "After that time we delete the data, unless a law requires us to keep it longer. You can ask us to delete it sooner (section 7).",
        ],
      },
      {
        id: "terceros",
        heading: "6. Who processes your data",
        paragraphs: [
          "We do not sell your data or share it with third parties for their own purposes. To run this site we use providers that process information on our behalf:",
        ],
        items: [
          `Web3Forms: receives and delivers to us the messages sent through the contact form, and keeps a copy of each one for ${formCopyDays} days. It may also record the IP address and the browser the message was sent from. It uses servers outside Mexico.`,
          "Cloudflare: hosts this website, manages its domain and forwards the business email. To show you the site and protect it from attacks, it processes your IP address.",
          "Neon: hosts the database where the anonymous site statistics are stored.",
          "WhatsApp (Meta): if you message us on WhatsApp, the conversation is also governed by that platform's privacy notice.",
        ],
      },
      {
        id: "arco",
        heading: "7. Your rights (ARCO) and how to withdraw consent",
        paragraphs: [
          "You have the right to access your data, correct it if it is inaccurate, delete it or object to its use (ARCO rights), and to withdraw your consent at any time.",
          `To exercise them, send us your request on WhatsApp or through the contact form, or call ${site.phone}, stating your name, a way to reply to you and which right you want to exercise.`,
          "We will answer within 20 working days of receiving your request and, if it is granted, carry it out within the 15 working days after our answer, as the law sets out.",
        ],
      },
      {
        id: "menores",
        heading: "8. Minors",
        paragraphs: [
          "Our services are for adults. We see minors only with their mother, father or guardian present, who makes the booking and gives us the details.",
          "We do not knowingly collect data from minors through the form. If you believe a minor sent us their data, tell us and we will delete it.",
        ],
      },
      {
        id: "cookies",
        heading: "9. Cookies and tracking",
        paragraphs: [
          "This site does not use advertising or tracking cookies. It only stores in your browser your language preference, to remember whether you prefer Spanish or English, and what you type in the contact form while the tab stays open, so you do not lose it if you reload the page or change language. That draft does not leave your browser and is deleted when you send the message or close the tab.",
          "If you ask us not to measure your visits (section 10), that choice is also stored in your browser. If we add cookies in the future, we will update this notice and ask for your consent when needed.",
        ],
      },
      {
        id: "estadisticas",
        heading: "10. Anonymous site statistics",
        paragraphs: [
          "To know how many people visit the site and what interests them, we measure its use with our own tool, without cookies and without storing your IP address. We measure:",
        ],
        items: [
          "The pages you visit, the language, the time you spend on them and how far you scroll.",
          "How fast the site loads and responds on your device (loading times, with no data about you), to find and fix problems.",
          "Where you came from (for example Google, Google Maps, Instagram or Facebook) and the link you used.",
          "Your approximate location (country, state and city) and the kind of device, browser and operating system, only as categories.",
          "Whether you click WhatsApp, phone, email or social links, and whether you start or send the form, but never what you type in it.",
        ],
        closing: [
          "We do not store your IP address in our statistics or in the site's logs, nor your name or anything that could identify you. Cloudflare, which hosts the site, processes your IP address to show you the page and protect it from attacks. To count visits we use a code calculated with a secret value that changes every day and is deleted, so we cannot recognize you from one day to the next.",
          "We respect the Do Not Track signal and the Global Privacy Control of your browser: if either is on, we do not measure your visit. We keep individual events for 13 months at most and after that we only keep totals.",
          `You can also ask us yourself not to measure your visits. Open this address once in your browser: ${optOutAddress}`,
          `To allow it again, open this one: ${optOutAddress}=0`,
        ],
      },
      {
        id: "cambios",
        heading: "11. Changes to this notice",
        paragraphs: [
          "If this notice changes, we will publish the updated version on this page and change the date of the last update.",
        ],
      },
    ],
  },
};
