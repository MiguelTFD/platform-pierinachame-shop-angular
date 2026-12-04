import {
  FaqGroup, ServiceCategory, StatItem, Testimonial, Transformation,
} from '../core/models';

export const WHATSAPP_NUMBER = '51929247255';
export const WHATSAPP_DISPLAY = '+51 929 247 255';
export const STUDIO_EMAIL = 'pierinachamestudio@gmail.com';
export const STUDIO_ADDRESS = 'Av. Francisco Irazola, Satipo, Junín';
export const STUDIO_HOURS = 'Lunes a domingo · 09:00 a.m. – 9:00 p.m.';
export const MAPS_URL =
  'https://www.google.com/maps/place/Avenida+Francisco+Irazola,+Satipo+12261/@-11.255,-74.6374,17z/data=!4m6!3m5!1s0x910bc0ff3a050727:0xcbb669b6b28625e3!8m2!3d-11.2534415!4d-74.6348182!16s%2Fg%2F11rxrjr8p8?hl=es&entry=ttu';

export const HERO_PHOTOS: { src: string; alt: string }[] = [
  { src: 'img/unas.jpeg', alt: 'Trabajo Pierina Chame 1' },
  { src: 'img/maquillaje-de-novia-glam.jpg', alt: 'Trabajo Pierina Chame 2' },
  { src: 'img/coreano.jpg', alt: 'Trabajo Pierina Chame 3' },
  { src: 'img/download.jpg', alt: 'Trabajo Pierina Chame 4' },
];

export const MARQUEE_ITEMS: string[] = [
  'Manicure', 'Pedicure', 'Microshading de cejas', 'Powder brows',
  'Micropigmentación de labios', 'Neutralización de labios', 'Efecto foxy eyes',
  'Lifting de pestañas', 'Keratina', 'Botox capilar', 'Tratamientos faciales',
  'Maquillaje profesional',
];

export const STUDIO_STATS: StatItem[] = [
  { value: 150, label: '+ clientas satisfechas' },
  { value: 5, decimals: 1, label: 'Rating ★' },
  { value: 6, label: 'Especialidades' },
  { value: 6, label: 'Días a la semana · 9 a 9' },
];

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    name: 'Manos y pies',
    image: 'img/manosypies.png',
    services: ['Manicure', 'Pedicure', 'Uñas acrílicas'],
  },
  {
    name: 'Cejas',
    image: 'img/micro.png',
    services: ['Microshading de cejas', 'Powder brows', 'Micropigmentación de cejas', 'Laminado de cejas'],
  },
  {
    name: 'Labios',
    image: 'img/boca.png',
    services: ['Micropigmentación de labios', 'Neutralización de labios', 'Delineado permanente'],
  },
  {
    name: 'Pestañas',
    image: 'img/ojo.png',
    services: ['Efecto foxy eyes', 'Lifting de pestañas', 'Lifting coreano'],
  },
  {
    name: 'Cabello',
    image: 'img/pelo.png',
    services: ['Keratina', 'Botox capilar', 'Color + hidratación (tinte, balayage)', 'Peinados'],
  },
  {
    name: 'Rostro y maquillaje',
    image: 'img/makeup.png',
    services: ['Tratamientos faciales', 'Maquillaje profesional', 'Looks para eventos'],
  },
];

export const PROCESS_STEPS: string[] = [
  'Solicitas tu cita o evaluación.',
  'Recepción confirma fecha y hora.',
  'La especialista evalúa lo que buscas.',
  'Recibes propuesta y precio claros.',
  'Realizamos el servicio y te damos cuidados.',
];

export const TRANSFORMATIONS: Transformation[] = [
  {
    title: 'Cejas',
    description: 'Microblading y micropigmentación.',
    before: 'img/cejas-antes.png',
    after: 'img/cejas-despues.png',
  },
  {
    title: 'Cabello maltratado',
    description: 'Antes y después de keratina.',
    before: 'img/keratinas.png',
    after: 'img/keratinabefore.png',
  },
  {
    title: 'Botox capilar',
    description: 'Hidratación y brillo visibles.',
    before: 'img/botoxx.png',
    after: 'img/botoxdespues.png',
  },
  {
    title: 'Labios',
    description: 'Micropigmentación de labios.',
    before: 'img/labios-antes.png',
    after: 'img/labios-despues.png',
  },
  {
    title: 'Pestañas',
    description: 'Lifting y efecto foxy eyes.',
    before: 'img/pestanas-antes.png',
    after: 'img/pestanas-despues.png',
  },
  {
    title: 'Color',
    description: 'Balayage y color con hidratación.',
    before: 'img/color-antes.png',
    after: 'img/color-despues.png',
  },
];

export const TESTIMONIAL_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'keratina', label: 'Keratina' },
  { id: 'botox', label: 'Botox capilar' },
  { id: 'microblading', label: 'Microblading' },
  { id: 'labios', label: 'Labios' },
  { id: 'pestanas', label: 'Pestañas' },
];

export const TESTIMONIALS: Testimonial[] = [
  { text: 'Mi cabello pasó de maltratado a sedoso y con un brillo', author: 'Andrea M.', initials: 'AM', categories: ['keratina'] },
  { text: 'El botox capilar me dejó el cabello suave y brillante. Me explicaron todo el proceso.', author: 'Carolina R.', initials: 'CR', categories: ['botox'] },
  { text: 'Mis cejas quedaron naturales, justo como las quería. Me encantó el resultado.', author: 'Valeria L.', initials: 'VL', categories: ['microblading'] },
  { text: 'Mis labios con color y forma perfectos, sin verse exagerados.', author: 'Karen S.', initials: 'KS', categories: ['labios'] },
  { text: 'Mi mirada cambió por completo con el lifting. Trato muy atento.', author: 'Lucía P.', initials: 'LP', categories: ['pestanas'] },
  { text: 'Buena atención, de verdad evaluaron mi cabello y me propusieron lo ideal.', author: 'Mariela T.', initials: 'MT', categories: ['keratina', 'botox'] },
];

export const FAQ_GROUPS: FaqGroup[] = [
  {
    title: 'Visita',
    questions: [
      { question: '¿Dónde queda el salón?', answer: 'Av. Francisco Irazola, Satipo, Junín.' },
      { question: '¿Cuál es el horario de atención?', answer: 'Atendemos de lunes a domingo, de 9:00 a.m. a 9:00 p.m.' },
    ],
  },
  {
    title: 'Reservas',
    questions: [
      { question: '¿Cómo reservo una cita?', answer: 'Envía tu solicitud desde el formulario o escríbenos por WhatsApp. Fecha y hora son una preferencia: recepción te escribe para confirmar.' },
      { question: '¿Puedo reservar sin saber qué servicio necesito?', answer: 'Sí. Elige «Solicitar evaluación» y te asesoramos.' },
    ],
  },
  {
    title: 'Evaluación',
    questions: [
      { question: '¿Necesito una evaluación antes del servicio?', answer: 'Para color, tratamientos y transformaciones, sí: el servicio adecuado y el precio final se definen en una evaluación personalizada.' },
      { question: '¿Cómo funciona la evaluación?', answer: 'La especialista revisa lo que buscas y te presenta una propuesta con su precio antes de empezar. Tú decides si la aceptas.' },
    ],
  },
];
