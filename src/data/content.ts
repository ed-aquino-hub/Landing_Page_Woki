import { brand, breadcrumbLabels } from './site';

export interface ContentItem {
  title: string;
  description: string;
}

export interface IconItem extends ContentItem {
  iconPath: string;
}

export interface JourneyStep extends ContentItem {
  detail?: string;
  visual?:
    | { type: 'pills'; items: string[] }
    | { type: 'pin'; label: string; value: string }
    | { type: 'fare'; base: number; currency: string; adjustments: number[]; label: string }
    | { type: 'checks'; items: string[] }
    | { type: 'earnings'; items: string[] };
}

export interface QuestionItem { question: string; answer: string }
export interface LabeledItem extends ContentItem { iconPath?: string; bullets?: string[] }

export const passengerJourneyTitle = 'Así es un viaje con Woki';
export const passengerJourneySubtitle = 'Desde que pides el taxi hasta que llegas, sabes qué sigue en cada momento.';
export const passengerJourney: JourneyStep[] = [
  { title: 'Pides en segundos', description: 'Dices dónde estás y a dónde vas. Nada más.', detail: 'Añade una referencia, como “frente al grifo”, para que el conductor te ubique.', visual: { type: 'pills', items: ['Recogida', 'Destino', 'Referencia opcional'] } },
  { title: 'Comparas antes de subir', description: 'Compara los datos que aparecen en la app con el taxi.', detail: 'Revisa nombre, vehículo y placa. Si algo no coincide, no subas.', visual: { type: 'checks', items: ['Conductor', 'Vehículo', 'Placa'] } },
  { title: 'Confirmas con tu PIN', description: 'El conductor ingresa un código único antes de iniciar.', detail: 'El viaje empieza solo cuando el conductor ingresa tu PIN.', visual: { type: 'pin', label: 'PIN de ejemplo', value: brand.demoPin } },
  { title: 'Llegas, pagas y calificas', description: 'Efectivo o billetera digital. Tu reseña ayuda a otros.', detail: 'Sigue el recorrido, coordina por llamada o WhatsApp y, al final, califica al conductor.', visual: { type: 'pills', items: ['Efectivo', 'Billetera digital', '★★★★★'] } },
];

export const passengerSafetyTools: LabeledItem[] = [
  { title: 'Datos del taxi', description: 'Compara el nombre, el vehículo y la placa con lo que ves al llegar.', iconPath: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zM9 12l2 2 4-4' },
  { title: 'PIN por viaje', description: 'El conductor ingresa este código para iniciar el viaje.', iconPath: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zM9.5 12.5V11a2.5 2.5 0 015 0v1.5M9 12.5h6v4H9z' },
  { title: 'Seguimiento en tiempo real', description: 'Mira el mapa y cuánto falta para llegar.', iconPath: 'M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11zM12 10m-2.5 0a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0' },
  { title: 'Llamada o WhatsApp', description: 'Coordina con tu conductor cuando aceptes su oferta.', iconPath: 'M5 5h14a2 2 0 012 2v8a2 2 0 01-2 2h-7l-5 4v-4H5a2 2 0 01-2-2V7a2 2 0 012-2z' },
  { title: 'Reseñas reales', description: 'Consulta las calificaciones de otros pasajeros.', iconPath: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z' },
];

export const paymentOptions: LabeledItem[] = [
  { title: 'Efectivo', description: 'Paga directamente al conductor al finalizar el viaje. Ten listo el monto acordado.', iconPath: 'M3 7.5h18v11H3zM3 7.5l2-3h14l2 3M16 13h2M7 11v4' },
  { title: 'Billetera digital', description: 'Yape, Plin y otros. Coordina con el conductor cuál está disponible antes de iniciar.', iconPath: 'M7 2.75h10a1.5 1.5 0 011.5 1.5v15.5a1.5 1.5 0 01-1.5 1.5H7a1.5 1.5 0 01-1.5-1.5V4.25A1.5 1.5 0 017 2.75zM9 6h6M10 18h4' },
];

export const driverPaymentOptions: LabeledItem[] = [
  { title: 'Comisión por viaje · 15 %', description: 'Una opción flexible para adaptar el pago a la cantidad de viajes que realizas.', bullets: ['Pagas el 15 % por cada viaje completado.', 'Pensado para quienes conducen ocasionalmente.', 'Sin mensualidad fija.', 'Si no haces viajes, no pagas comisión.'], iconPath: 'M12 2.75a9.25 9.25 0 100 18.5 9.25 9.25 0 000-18.5zM8 16l8-8M8.5 8.5h.01M15.5 15.5h.01' },
  { title: 'Plan mensual · S/ 50', description: 'Una cuota fija para organizar el costo del servicio en cada periodo de 30 días.', bullets: ['Pagas S/ 50 al cierre de cada periodo de 30 días.', 'Pensado para quienes conducen a diario.', 'Sin comisión por viaje.', 'Pago fijo, trabaja lo que quieras.'], iconPath: 'M6 3v3M18 3v3M4 8h16M5 5h14a1 1 0 011 1v13H4V6a1 1 0 011-1zM8 12h3M8 16h3' },
];

export const passengerFaqs: QuestionItem[] = [
  { question: '¿Qué datos puedo comparar antes de subir?', answer: 'Compara el nombre, el vehículo y la placa que aparecen en la app con el taxi. Si algo no coincide, no subas. El PIN se usa para iniciar el viaje.' },
  { question: '¿Qué hago si algo no coincide?', answer: `No subas. Revisa conductor, vehículo y placa en la app y escríbenos a ${brand.email}.` },
  { question: '¿Puedo seguir mi viaje?', answer: 'Sí. Ves al conductor en el mapa y el tiempo de llegada.' },
  { question: '¿Puedo hablar con mi conductor?', answer: 'Sí. Cuando aceptas su oferta, puedes llamarlo o escribirle por WhatsApp hasta que termine el viaje.' },
  { question: '¿Cómo pago mi viaje?', answer: 'Puedes pagar al conductor en efectivo o con una billetera digital, como Yape o Plin.' },
];

export const driverJourney: JourneyStep[] = [
  { title: 'Te conectas cuando quieras', description: 'Tocas «Conectarme» y recibes solicitudes cerca de ti.', detail: 'Puedes conectarte y desconectarte cuando quieras. No hay horarios fijos.', visual: { type: 'pills', items: ['Conectado', 'Sin horarios fijos'] } },
  { title: 'Ves el viaje completo', description: 'Antes de aceptar, todo está a la vista.', detail: 'Recogida, destino, distancia, tiempo y forma de pago, antes de decidir si aceptas.', visual: { type: 'pills', items: ['Recogida', 'Destino', 'Distancia', 'Pago'] } },
  { title: 'Participas en tu tarifa', description: 'Acepta la propuesta o súmale un poco.', detail: 'Revisa la propuesta y elige si la aceptas o ajustas con las opciones disponibles.', visual: { type: 'fare', base: 8, currency: 'S/', adjustments: [1, 2, 3], label: 'Tarifa de ejemplo' } },
  { title: 'Cierras con tus números', description: 'Lo ganado hoy y en la semana, a la vista.', detail: 'Consultas lo ganado en el día, en la semana y tu historial de viajes.', visual: { type: 'earnings', items: ['Ganado hoy', 'Esta semana'] } },
];

export const driverSafety: LabeledItem[] = [
  { title: 'Perfiles revisados', description: 'El equipo revisa los documentos antes de activar cada perfil.' },
  { title: 'Conoces el viaje antes', description: 'Recogida, destino, distancia, tiempo y forma de pago a la vista.' },
  { title: 'PIN compartido', description: 'Pasajero y conductor confirman la misma referencia antes de iniciar.' },
  { title: 'Soporte por correo y WhatsApp', description: `Si surge un problema, escribe a ${brand.email} o al WhatsApp de soporte que muestra la app.` },
];

export const driverRequirements = {
  title: 'Requisitos y registro',
  subtitle: 'Prepara estos datos para enviar tu perfil a revisión.',
  requirements: ['Licencia de conducir', 'Documento de identidad (DNI, carné de extranjería o CPP)', 'SOAT o AFOCAT vigente, para servicio de taxi', 'Inspección técnica vehicular', 'Tarjeta de propiedad', 'Certificado de antecedentes penales', 'Foto con tu documento'],
  steps: [
    { title: 'Elige perfil de conductor', description: 'Selecciónalo al crear tu cuenta en la app.' },
    { title: 'Envía tus documentos', description: 'Completa tus datos y adjunta la información solicitada.' },
    { title: 'Te validamos y activamos', description: 'El equipo revisa tu perfil antes de activarlo.' },
  ],
} as const;

export const driverFaqs: QuestionItem[] = [
  { question: '¿Cómo me registro como conductor?', answer: 'Descarga la app, elige la opción de conductor y sube tus documentos. Nuestro equipo los revisa y te activa.' },
  { question: '¿Puedo elegir mis viajes?', answer: 'Sí. Puedes revisar la información de cada solicitud y decidir si la aceptas.' },
  { question: '¿Puedo ajustar la tarifa?', answer: 'Puedes aceptar la propuesta o elegir un ajuste entre las opciones que muestre la app.' },
  { question: '¿Puedo conectarme a cualquier hora?', answer: 'Puedes conectarte cuando quieras; no hay horarios fijos.' },
  { question: '¿Cuándo recibo mi pago?', answer: 'El pasajero te paga directamente, en efectivo o con billetera digital, al terminar el viaje.' },
  { question: '¿Cuándo pago a Woki?', answer: 'Cada periodo dura 30 días y empieza con tu primer viaje. Al cierre tienes un día de gracia para pagar por Yape. Si no pagas, tu perfil se bloquea hasta que confirmemos tu pago.' },
  { question: '¿Puedo trabajar con un auto que no es mío?', answer: 'Sí, con uno alquilado o prestado. Debe tener todos sus documentos en regla, con SOAT o AFOCAT para taxi. Subes el contrato o, si no tienes, declaras en la app que el dueño te autoriza.' },
];

export const passengerFinalDestination = {
  eyebrow: 'Tu siguiente viaje',
  title: 'Cuando quieras moverte, Woki está cerca',
  text: 'Descubre el recorrido completo antes de pedir tu taxi.',
  primaryLabel: 'Ver cómo funciona',
  primaryHref: '/como-funciona',
  secondaryLabel: 'Contactar a Woki',
  secondaryHref: '/contacto',
} as const;

export const faqs: { question: string; answer: string }[] = [
  { question: `¿Dónde funciona ${brand.name}?`, answer: `${brand.name} está disponible en ${brand.city} y alrededores. Pronto llegaremos a más ciudades.` },
  { question: '¿Qué datos puedo comparar antes de subir?', answer: 'Compara el nombre, el vehículo y la placa que aparecen en la app con el taxi. El PIN se usa para iniciar el viaje.' },
  { question: '¿Cómo pago mi viaje?', answer: 'Puedes pagar al conductor en efectivo o con una billetera digital, como Yape o Plin.' },
  { question: '¿Puedo seguir mi viaje en tiempo real?', answer: 'Sí. Ves al conductor en el mapa, su placa, su vehículo y el tiempo de llegada. Cuando aceptas su oferta, también puedes llamarlo o escribirle por WhatsApp.' },
  { question: '¿Cómo me registro como conductor?', answer: 'Descarga la app, elige la opción de conductor y sube tus documentos. Nuestro equipo los revisa y te activa.' },
];

const casaColores = ['#0b7480', '#1f95a0', '#65d9dd', '#e9f7f8', '#2a8a94', '#f5a524'];
export const casas = Array.from({ length: 34 }, (_, i) => {
  const w = 18 + ((i * 7) % 9), h = 14 + ((i * 5) % 11);
  return { x: 290 + i * 26 + ((i * 13) % 9), w, top: 106 - h, c: casaColores[i % 9 === 4 ? 5 : i % 5] };
}).filter((c) => c.x + c.w < 650 || c.x > 790);

export type StructuredPage = 'home' | 'about' | 'contact';

export function buildJsonLd(_site?: URL, page: StructuredPage = 'home') {
  const base = new URL(brand.siteUrl);
  const organizationId = `${base.href}#organization`;
  const websiteId = `${base.href}#website`;
  const organization: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['Organization', 'LocalBusiness', 'TaxiService'],
    '@id': organizationId,
    name: brand.projectName,
    url: base.href,
    logo: { '@type': 'ImageObject', url: new URL('/favicon.svg', base).href, caption: `${brand.name} logo` },
    areaServed: [
      { '@type': 'City', name: brand.city },
      { '@type': 'AdministrativeArea', name: brand.region },
      { '@type': 'Country', name: brand.country },
    ],
    address: { '@type': 'PostalAddress', addressLocality: brand.city, addressRegion: brand.region, addressCountry: 'PE' },
  };
  if (!brand.whatsappIsTemporary) organization.telephone = brand.whatsapp;
  if (!brand.emailIsTemporary) organization.email = brand.email;

  const structuredData: Record<string, unknown>[] = [
    organization,
    { '@context': 'https://schema.org', '@type': 'WebSite', '@id': websiteId, name: brand.projectName, url: base.href, inLanguage: 'es-PE', publisher: { '@id': organizationId } },
  ];

  const playUrl = import.meta.env.PUBLIC_GOOGLE_PLAY_URL?.trim();
  if (playUrl) structuredData.push({ '@context': 'https://schema.org', '@type': 'MobileApplication', name: brand.projectName, operatingSystem: 'Android', applicationCategory: 'TravelApplication', url: playUrl, downloadUrl: playUrl, isPartOf: { '@id': websiteId } });

  if (page === 'home') {
    structuredData.push(buildFaqJsonLd(faqs));
    return structuredData;
  }

  const pagePath = page === 'about' ? '/nosotros' : '/contacto';
  const pageName = page === 'about' ? breadcrumbLabels.about : breadcrumbLabels.contact;
  const pageUrl = new URL(pagePath, base).href;
  structuredData.push({ '@context': 'https://schema.org', '@type': page === 'about' ? 'AboutPage' : 'ContactPage', '@id': `${pageUrl}#page`, name: `${pageName} | ${brand.name}`, url: pageUrl, isPartOf: { '@id': websiteId }, mainEntity: { '@id': organizationId } });
  structuredData.push({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: base.href },
      { '@type': 'ListItem', position: 2, name: pageName, item: pageUrl },
    ],
  });
  return structuredData;
}

export function buildSectionJsonLd(_site: URL | undefined, path: string, name: string, description: string, crumb = name) {
  const base = new URL(brand.siteUrl);
  const url = new URL(path, base).href;
  return [
    { '@context': 'https://schema.org', '@type': 'WebPage', name, description, url, isPartOf: { '@id': `${base.href}#website` }, about: { '@id': `${base.href}#organization` }, inLanguage: 'es-PE' },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: base.href },
      { '@type': 'ListItem', position: 2, name: crumb, item: url },
    ] },
  ];
}

/** JSON-LD FAQPage a partir de la misma lista que se muestra en la página. */
export function buildFaqJsonLd(items: QuestionItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ question, answer }) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })),
  };
}

export const contacto = {
  email: brand.email,
  legalEmail: brand.legalEmail,
  emailIsTemporary: brand.emailIsTemporary,
  ubicacion: `${brand.city}, ${brand.region}, ${brand.country}`,
  whatsapp: brand.whatsapp,
  whatsappIsTemporary: brand.whatsappIsTemporary,
};

export const values: IconItem[] = [
  { title: 'Información del viaje', description: 'Consulta los datos del taxi y el PIN para iniciar el recorrido.', iconPath: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zM9 12l2 2 4-4' },
  { title: 'Cercanía', description: 'Conectamos a vecinos con taxistas de la ciudad, con trato cercano.', iconPath: 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z' },
  { title: 'Modernidad', description: 'Tecnología actual para pedir, seguir y pagar tu viaje sin complicaciones.', iconPath: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z' },
  { title: 'Facilidad de uso', description: 'Una app simple: pides tu taxi en segundos, sin vueltas.', iconPath: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2' },
];

export const companyPurpose = {
  introduction: `${brand.name} es una propuesta de movilidad urbana nacida para acercar a pasajeros y conductores de ${brand.city}. Queremos que cada viaje se entienda mejor desde que se solicita hasta que termina.`,
  mission: `Conectar a las personas que necesitan movilizarse con conductores locales a través de una experiencia digital clara, cercana y útil para la realidad de ${brand.city}.`,
  vision: 'Impulsar una movilidad urbana más conectada y confiable, creciendo junto a las comunidades y poniendo la tecnología al servicio de las personas.',
} as const;

export const companyPillars: IconItem[] = [
  { title: 'Escuchamos la ciudad', description: `Diseñamos Woki pensando en las necesidades cotidianas de pasajeros y conductores de ${brand.city}.`, iconPath: 'M4 5h16v11H8l-4 4V5zM8 9h8M8 12h5' },
  { title: 'Conectamos a las personas', description: 'Acercamos a pasajeros y conductores para que coordinen su viaje desde una misma plataforma.', iconPath: 'M16 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M10 11a4 4 0 100-8 4 4 0 000 8zM20 8v6M23 11h-6' },
  { title: 'Damos claridad al viaje', description: 'Mostramos información útil del recorrido y la tarifa antes de que el conductor acepte.', iconPath: 'M4 5h16v14H4zM8 9h8M8 13h5M16 16h.01' },
  { title: 'Acompañamos el recorrido', description: 'Integramos herramientas como el PIN y el seguimiento para ayudar a coordinar cada trayecto.', iconPath: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zM9 12l2 2 4-4' },
];
