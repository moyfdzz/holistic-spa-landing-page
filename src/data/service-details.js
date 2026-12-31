/**
 * The longer texts of each service page, in both languages. The card texts (name, short
 * description, benefits, photo) stay in `services.js`. Drafted for REL-72; the owner reviews the
 * wording. No prices and no medical promises: the pages say what the service is and how it
 * feels, and send health questions to the client's doctor.
 * @module data/service-details
 */

/**
 * @typedef {object} ServiceDetailText
 * @property {string} title - Title for search results, without the business name.
 * @property {string} description - Description for search results and sharing, about 150 characters.
 * @property {string[]} paragraphs - What the service is and how it is done.
 * @property {string[]} idealFor - Who it suits, as short items.
 * @property {string} [care] - What to do before booking, when the service has its own rule. It replaces the text every other service page shows (`servicePage.careText`), so the page gives one rule only.
 */

/** @type {Record<string, { es: ServiceDetailText, en: ServiceDetailText }>} */
export const serviceDetails = {
  relaxing: {
    es: {
      title: "Masaje relajante a domicilio en Monterrey",
      description:
        "Masaje relajante en tu casa, en Monterrey y municipios cercanos. Movimientos suaves para soltar el estrés y descansar mejor. Reserva por WhatsApp.",
      paragraphs: [
        "El masaje relajante usa movimientos largos, suaves y pausados sobre espalda, cuello, hombros, brazos y piernas. El ritmo es lento y la presión es ligera o media, siempre a tu gusto.",
        "Es el masaje ideal para desconectarte de la semana sin salir de tu casa: al terminar no tienes que manejar ni salir a la calle, solo seguir descansando.",
      ],
      idealFor: [
        "Días de mucho estrés o cansancio",
        "Si duermes mal o te cuesta desconectarte",
        "Tu primer masaje, si no sabes cuál elegir",
      ],
    },
    en: {
      title: "Relaxing massage at home in Monterrey",
      description:
        "Relaxing massage at your home, in Monterrey and nearby municipalities. Smooth, slow strokes to let go of stress and rest better. Book on WhatsApp.",
      paragraphs: [
        "A relaxing massage uses long, smooth and slow strokes on the back, neck, shoulders, arms and legs. The pace is slow and the pressure light or medium, always as you like it.",
        "It is the ideal massage to unwind from the week without leaving home: when it ends you do not have to drive or go out, you just keep resting.",
      ],
      idealFor: [
        "Stressful or tiring days",
        "People who sleep badly or find it hard to switch off",
        "Your first massage, if you are not sure which to choose",
      ],
    },
  },
  decontracting: {
    es: {
      title: "Masaje descontracturante a domicilio en Monterrey",
      description:
        "Masaje descontracturante en tu casa en Monterrey: presión firme en nudos de espalda, cuello y hombros para soltar la tensión. Reserva por WhatsApp.",
      paragraphs: [
        "El masaje descontracturante trabaja con presión firme y localizada sobre los nudos y las zonas tensas, sobre todo en espalda, cuello y hombros. La presión se ajusta contigo durante la sesión.",
        "Ayuda a soltar la tensión que se acumula por estar muchas horas sentado, por cargar peso o por el estrés. Es normal sentir la zona trabajada un poco sensible al día siguiente.",
      ],
      idealFor: [
        "Tensión en espalda, cuello u hombros",
        "Muchas horas frente a la computadora o manejando",
        "Quien prefiere un masaje firme",
      ],
    },
    en: {
      title: "Deep-tissue massage at home in Monterrey",
      description:
        "Deep-tissue massage at your home in Monterrey: firm pressure on knots in the back, neck and shoulders to release muscle tension. Book on WhatsApp.",
      paragraphs: [
        "A deep-tissue massage uses firm, focused pressure on knots and tense areas, mainly the back, neck and shoulders. The pressure is adjusted with you during the session.",
        "It helps release the tension that builds up from long hours sitting, carrying weight or stress. It is normal for the worked area to feel a little tender the next day.",
      ],
      idealFor: [
        "Tension in the back, neck or shoulders",
        "Long hours at a computer or driving",
        "People who like a firm massage",
      ],
    },
  },
  lymphatic: {
    es: {
      title: "Masaje linfático a domicilio en Monterrey",
      description:
        "Masaje linfático (drenaje linfático) en tu casa en Monterrey. Movimientos suaves y rítmicos que ayudan con la sensación de hinchazón. Reserva por WhatsApp.",
      paragraphs: [
        "El masaje linfático, también llamado drenaje linfático, usa movimientos muy suaves, lentos y rítmicos que siguen el recorrido de la circulación linfática, sobre todo en piernas, brazos y abdomen.",
        "Es un masaje ligero, sin presión fuerte. Muchas personas lo buscan por la sensación de piernas cansadas o hinchadas, por ejemplo después de un día de pie o de un viaje largo.",
      ],
      idealFor: [
        "Sensación de piernas cansadas o hinchadas",
        "Muchas horas de pie o sentado",
        "Quien busca un masaje suave",
      ],
    },
    en: {
      title: "Lymphatic drainage at home in Monterrey",
      description:
        "Lymphatic drainage massage at your home in Monterrey. Gentle, rhythmic strokes that help with the feeling of swelling. Book on WhatsApp.",
      paragraphs: [
        "Lymphatic drainage uses very gentle, slow and rhythmic strokes that follow the path of the lymph flow, mainly on the legs, arms and abdomen.",
        "It is a light massage with no strong pressure. Many people look for it because of tired or swollen legs, for example after a day on their feet or a long trip.",
      ],
      idealFor: [
        "Tired or swollen-feeling legs",
        "Long hours standing or sitting",
        "People who want a gentle massage",
      ],
    },
  },
  shiatsu: {
    es: {
      title: "Masaje shiatsu a domicilio en Monterrey",
      description:
        "Masaje shiatsu en tu casa en Monterrey: técnica japonesa de presión con los dedos para relajar el cuerpo y calmar la mente. Reserva por WhatsApp.",
      paragraphs: [
        "El shiatsu es una técnica de origen japonés que aplica presión con los dedos, las palmas y los pulgares sobre puntos y líneas del cuerpo. La presión es sostenida y rítmica.",
        "Se busca un equilibrio entre relajación y alivio de la tensión. La sesión es tranquila y la presión se adapta a lo que te resulte cómodo.",
      ],
      idealFor: [
        "Quien quiere relajarse y soltar tensión a la vez",
        "Personas curiosas por técnicas orientales",
        "Cansancio general",
      ],
    },
    en: {
      title: "Shiatsu massage at home in Monterrey",
      description:
        "Shiatsu at your home in Monterrey: a Japanese finger-pressure technique to relax the body and calm the mind. Book on WhatsApp.",
      paragraphs: [
        "Shiatsu is a technique from Japan that applies pressure with the fingers, palms and thumbs on points and lines of the body. The pressure is steady and rhythmic.",
        "It aims for a balance between relaxation and relief of tension. The session is calm and the pressure is adapted to what feels comfortable to you.",
      ],
      idealFor: [
        "People who want to relax and release tension at once",
        "Anyone curious about Eastern techniques",
        "General tiredness",
      ],
    },
  },
  sport: {
    es: {
      title: "Masaje deportivo a domicilio en Monterrey",
      description:
        "Masaje deportivo en tu casa en Monterrey, antes o después de entrenar: prepara los músculos y mejora la flexibilidad. Reserva por WhatsApp.",
      paragraphs: [
        "El masaje deportivo combina técnicas firmes y estiramientos para preparar los músculos antes de un entrenamiento o una competencia, o para ayudar a recuperarlos después.",
        "Se enfoca en las zonas que más trabajas según tu deporte, como las piernas si corres, o la espalda y los hombros si nadas o levantas pesas.",
      ],
      idealFor: [
        "Quien corre, va al gimnasio o practica algún deporte",
        "Antes o después de una carrera o competencia",
        "Músculos cargados por el entrenamiento",
      ],
    },
    en: {
      title: "Sports massage at home in Monterrey",
      description:
        "Sports massage at your home in Monterrey, before or after training: prepares the muscles and improves flexibility. Book on WhatsApp.",
      paragraphs: [
        "A sports massage combines firm techniques and stretching to prepare the muscles before training or a competition, or to help them recover afterwards.",
        "It focuses on the areas your sport works most, such as the legs for runners or the back and shoulders for people who lift weights or swim.",
      ],
      idealFor: [
        "Runners, gym-goers and anyone who plays a sport",
        "Before or after a race or competition",
        "Muscles loaded from training",
      ],
    },
  },
  deepFacial: {
    es: {
      title: "Facial de limpieza profunda a domicilio en Monterrey",
      description:
        "Facial de limpieza profunda en tu casa en Monterrey: limpieza, exfoliación, extracción y mascarilla para una piel más limpia. Reserva por WhatsApp.",
      paragraphs: [
        "El facial de limpieza profunda sigue varios pasos: limpieza, exfoliación, extracción de impurezas y una mascarilla final. Dura 60 minutos.",
        "Deja la piel más limpia y fresca. Si tu piel es sensible o usas algún tratamiento dermatológico, avísanos por WhatsApp o en persona antes de tu facial.",
      ],
      idealFor: [
        "Poros obstruidos o piel con impurezas",
        "Quien quiere renovar la piel",
        "Un momento de cuidado personal en casa",
      ],
    },
    en: {
      title: "Deep-cleansing facial at home in Monterrey",
      description:
        "Deep-cleansing facial at your home in Monterrey: cleansing, exfoliation, extraction and a mask for cleaner, renewed skin. Book on WhatsApp.",
      paragraphs: [
        "The deep-cleansing facial follows several steps: cleansing, exfoliation, extraction of impurities and a final mask. It lasts 60 minutes.",
        "It leaves the skin cleaner and fresher. If your skin is sensitive or you follow a dermatological treatment, tell us on WhatsApp or in person before your facial.",
      ],
      idealFor: [
        "Clogged pores or skin with impurities",
        "People who want to renew their skin",
        "A self-care moment at home",
      ],
    },
  },
  moisturizingFacial: {
    es: {
      title: "Facial hidratante a domicilio en Monterrey",
      description:
        "Facial hidratante en tu casa en Monterrey: productos nutritivos y un suave masaje facial para una piel hidratada y luminosa. Reserva por WhatsApp.",
      paragraphs: [
        "El facial hidratante combina productos nutritivos con un masaje facial suave. Dura 60 minutos y es una experiencia muy relajante.",
        "Ayuda a la piel seca o apagada a recuperar hidratación y luminosidad, algo que se agradece con el clima seco y el sol de Monterrey. Si tu piel es sensible, avísanos por WhatsApp o en persona antes de tu facial.",
      ],
      idealFor: [
        "Piel seca, tirante o apagada",
        "Antes de un evento especial",
        "Quien busca un facial relajante",
      ],
    },
    en: {
      title: "Moisturizing facial at home in Monterrey",
      description:
        "Moisturizing facial at your home in Monterrey: nourishing products and a gentle facial massage that bring back hydration and glow. Book on WhatsApp.",
      paragraphs: [
        "The moisturizing facial combines nourishing products with a gentle facial massage. It lasts 60 minutes and is a very relaxing experience.",
        "It helps dry or dull skin get its hydration and glow back, something welcome with Monterrey's dry weather and sun. If your skin is sensitive, tell us on WhatsApp or in person before your facial.",
      ],
      idealFor: [
        "Dry, tight or dull skin",
        "Before a special event",
        "People who want a relaxing facial",
      ],
    },
  },
  prenatal: {
    es: {
      title: "Masaje prenatal a domicilio en Monterrey",
      description:
        "Masaje prenatal en tu casa en Monterrey, en posiciones cómodas, para descansar espalda, piernas y cadera durante el embarazo. Reserva por WhatsApp.",
      paragraphs: [
        "Durante el masaje prenatal estás de lado o recostada sobre almohadas, nunca boca abajo, para que estés cómoda. La presión es suave y se enfoca en espalda, cadera, piernas y pies.",
        "Recibirlo en casa evita traslados y te permite descansar después.",
      ],
      idealFor: [
        "Espalda, cadera o piernas cansadas en el embarazo",
        "Futuras mamás que necesitan un momento de descanso",
        "Quien prefiere no salir de casa",
      ],
      care: "Antes de reservar, consulta a tu médico. Cuéntanos por WhatsApp o en persona de cuántas semanas estás y si tienes una lesión reciente, alguna condición de salud o alguna indicación especial. Ofrecemos únicamente masajes profesionales.",
    },
    en: {
      title: "Prenatal massage at home in Monterrey",
      description:
        "Prenatal massage at your home in Monterrey, in comfortable positions, to rest your back, legs and hips during pregnancy. Book on WhatsApp.",
      paragraphs: [
        "During a prenatal massage you lie on your side or reclined on pillows, never face down, so you are comfortable. The pressure is gentle and focuses on the back, hips, legs and feet.",
        "Having it at home saves a trip and lets you rest afterwards.",
      ],
      idealFor: [
        "A tired back, hips or legs during pregnancy",
        "Moms-to-be who need a moment of rest",
        "People who prefer to stay at home",
      ],
      care: "Before booking, check with your doctor. Tell us on WhatsApp or in person how many weeks along you are and whether you have a recent injury, a health condition or any special instructions. We offer professional massage only.",
    },
  },
  craniofacial: {
    es: {
      title: "Masaje craneofacial a domicilio en Monterrey",
      description:
        "Masaje craneofacial en tu casa en Monterrey: maniobras suaves en cabeza, rostro, mandíbula y cuello para soltar la tensión. Sesiones de 15 o 30 minutos.",
      paragraphs: [
        "El masaje craneofacial trabaja con maniobras suaves sobre el cuero cabelludo, la frente, las sienes, la mandíbula y el cuello. Lo recibes en una posición cómoda, sin moverte de casa.",
        "Es un masaje corto, de 15 o 30 minutos, y se puede sumar a otro servicio. Ayuda a soltar la tensión que se acumula en la cara y la mandíbula por el estrés o por apretar los dientes.",
      ],
      idealFor: [
        "Tensión en la cara, la mandíbula o la cabeza",
        "Cansancio por pantallas",
        "Complemento de otro masaje o facial",
      ],
    },
    en: {
      title: "Craniofacial massage at home in Monterrey",
      description:
        "Craniofacial massage at your home in Monterrey: gentle techniques on the head, face, jaw and neck to release tension. 15 or 30-minute sessions.",
      paragraphs: [
        "A craniofacial massage uses gentle techniques on the scalp, forehead, temples, jaw and neck. You receive it lying down.",
        "It is a short massage, 15 or 30 minutes, and can be added to another service. It helps release the tension that builds up in the face and jaw from stress or clenching.",
      ],
      idealFor: [
        "Tension in the face, jaw or head",
        "Tiredness from screens",
        "An add-on to another massage or facial",
      ],
    },
  },
  reflexology: {
    es: {
      title: "Reflexología de pies y manos a domicilio en Monterrey",
      description:
        "Reflexología de pies y manos en tu casa en Monterrey: presión suave en puntos específicos para relajarte. Sesiones de 15 o 30 minutos.",
      paragraphs: [
        "La reflexología aplica presión suave con los dedos sobre puntos específicos de los pies y las manos. La recibes en una posición muy cómoda.",
        "Es una sesión corta, de 15 o 30 minutos, que se puede sumar a otro servicio. Es muy relajante y ayuda con el cansancio de un día largo.",
      ],
      idealFor: [
        "Pies cansados después de un día largo",
        "Quien busca relajarse en poco tiempo",
        "Complemento de otro masaje",
      ],
    },
    en: {
      title: "Foot and hand reflexology at home in Monterrey",
      description:
        "Foot and hand reflexology at your home in Monterrey: gentle pressure on specific points to relax and ease tiredness. 15 or 30-minute sessions.",
      paragraphs: [
        "Reflexology applies gentle finger pressure on specific points of the feet and hands. You receive it lying down, in full comfort.",
        "It is a short session, 15 or 30 minutes, that can be added to another service. It is very relaxing and helps with the tiredness of a long day.",
      ],
      idealFor: [
        "Tired feet after a long day",
        "People who want to relax in a short time",
        "An add-on to another massage",
      ],
    },
  },
};
