export interface ServiceCategory {
  name: string;
  image: string;
  services: string[];
}

export interface Transformation {
  title: string;
  description: string;
  before: string;
  after: string;
}

export interface Testimonial {
  text: string;
  author: string;
  initials: string;
  categories: string[];
}

export interface FaqQuestion {
  question: string;
  answer: string;
}

export interface FaqGroup {
  title: string;
  questions: FaqQuestion[];
}

export interface StatItem {
  value: number;
  decimals?: number;
  label: string;
}

/* ---------- Team ---------- */
export interface Professional {
  id: string;
  name: string;
  specialty: string;      // e.g. "Manicurista"
  categories: string[];   // categories handled
  photo: string;          // base64 image or '' when unset
  phone: string;
  active: boolean;
}

/* ---------- Appointments ---------- */
export const APPOINTMENT_STATUSES = ['pendiente', 'confirmada', 'atendida', 'cancelada'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const PAYMENT_METHODS = ['Efectivo', 'Yape', 'Plin', 'Tarjeta'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const BOOKING_MODES = ['Cita para un servicio', 'Solicitar evaluación'] as const;
export type BookingMode = (typeof BOOKING_MODES)[number];

export const CONSULTATION_SERVICE = 'Aún no lo sé · quiero asesoría';

export interface Payment {
  method: PaymentMethod;
  amount: number;
  date: string;           // YYYY-MM-DD
}

export interface Appointment {
  id: string;
  mode: BookingMode;
  clientName: string;
  phone: string;
  service: string;
  category: string;
  professionalId: string;
  date: string;           // YYYY-MM-DD
  time: string;           // HH:MM (24h)
  duration: number;       // minutes
  price: number;          // S/
  status: AppointmentStatus;
  payment: Payment | null;
  source: 'web' | 'panel';
}

export type PaidAppointment = Appointment & { payment: Payment };

export function isPaidAppointment(appointment: Appointment): appointment is PaidAppointment {
  return appointment.payment !== null;
}

export function isPaymentMethod(value: string): value is PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value);
}

export function isAppointmentStatus(value: string): value is AppointmentStatus {
  return (APPOINTMENT_STATUSES as readonly string[]).includes(value);
}

/* ---------- Panel ---------- */
export type Role = 'admin' | 'professional';

export interface User {
  email: string;
  password: string;
  name: string;
  role: Role;
  professionalId: string; // '' if not linked to a professional
}

export interface Session {
  email: string;
  name: string;
  role: Role;
  professionalId: string;
}

interface MenuItem {
  id: string;
  icon: string;
  label: string;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

export interface RoleConfig {
  label: string;
  groups: MenuGroup[];
}

export interface ServiceItem {
  id: string;
  name: string;
  category: string;
  duration: number;
  price: number;
  description: string;
  active: boolean;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  stock: number;
  minStock: number;
}
