/* ---------- Public Landing Static Models ---------- */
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

/* ---------- Pagination Wrapper ---------- */
export interface PageResponse<T> {
  content?: T[];
  items?: T[];
  data?: T[];
  totalElements?: number;
  totalPages?: number;
  number?: number;
  size?: number;
}

export function extractList<T>(response: T[] | PageResponse<T> | null | undefined): T[] {
  if (!response) return [];
  if (Array.isArray(response)) return response;
  if (Array.isArray(response.content)) return response.content;
  if (Array.isArray(response.items)) return response.items;
  if (Array.isArray(response.data)) return response.data;
  return [];
}

/* ---------- Auth & Sessions ---------- */
export type UserKind = 'staff' | 'client';
export type Role = 'admin' | 'professional';

export interface ClientProfile {
  id: number;
  firstName: string;
  lastName: string;
  address: string;
  phoneNumber: string;
  email: string;
  documentType?: string | null;
  documentNumber?: string | null;
  isActive?: boolean;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClientAuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  client: ClientProfile;
}

export interface ClientRegisterRequest {
  firstName: string;
  lastName: string;
  address: string;
  phoneNumber: string;
  email: string;
  password: string;
  documentType?: string;
  documentNumber?: string;
}

export interface ClientUpdateRequest {
  firstName: string;
  lastName: string;
  address: string;
  phoneNumber: string;
  documentType?: string;
  documentNumber?: string;
}

export interface KeycloakTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  refresh_expires_in?: number;
  token_type: string;
}

export interface Session {
  kind: UserKind;
  accessToken: string;
  refreshToken?: string;
  issuedAt?: number; // epoch ms
  expiresAt: number; // epoch ms
  refreshExpiresAt?: number; // epoch ms (Keycloak refresh_expires_in)
  email: string;
  name: string;
  roles: string[]; // e.g. ['ROLE_ADMIN', 'ROLE_STAFF'] | ['ROLE_SPECIALIST', 'ROLE_STAFF'] | ['ROLE_CLIENT']
  staffRole?: Role;
  specialistId?: string; // Keycloak UUID for staff
  clientId?: number;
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

/* ---------- Specialists & Roles (Keycloak + Profiles API) ---------- */
export interface SpecialistProfile {
  id: string; // UUID
  email?: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  specialty: string;
  bio?: string;
  avatarUrl?: string | null;
  documentType?: string | null;
  documentNumber?: string | null;
  isActive?: boolean;
  active?: boolean;
  roles?: string[];
}

export interface CreateSpecialistRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  specialty: string;
  bio?: string;
  documentType?: string;
  documentNumber?: string;
  roles: string[];
  isActive: boolean;
}

export interface UpdateSpecialistRequest {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  specialty: string;
  bio?: string;
  documentType?: string;
  documentNumber?: string;
  isActive: boolean;
}

export interface UpdateOwnProfileRequest {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  specialty?: string;
  bio?: string;
}

export interface RoleInfo {
  name: string;
  description?: string;
}

export function specialistFullName(profile: Pick<SpecialistProfile, 'firstName' | 'lastName'>): string {
  return `${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim();
}

export function isEntityActive(entity: { isActive?: boolean; active?: boolean } | null | undefined): boolean {
  if (!entity) return false;
  if (typeof entity.isActive === 'boolean') return entity.isActive;
  if (typeof entity.active === 'boolean') return entity.active;
  return true;
}

/* ---------- Beauty Service Categories & Services ---------- */
export interface ServiceCategoryItem {
  id: number;
  name: string;
  description?: string;
  imageUrl?: string | null;
  isActive?: boolean;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SaveServiceCategoryRequest {
  name: string;
  description?: string;
  imageUrl?: string | null;
}

export interface ServiceItem {
  id: number;
  name: string;
  description: string;
  categoryId?: number;
  categoryName?: string;
  category?: string;
  durationMinutes: number;
  price: number;
  imageUrl?: string | null;
  isActive?: boolean;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateServiceRequest {
  name: string;
  description: string;
  categoryId: number;
  durationMinutes: number;
  price: number;
  imageUrl?: string;
}

export interface UpdateServiceRequest {
  name: string;
  description: string;
  categoryId: number;
  durationMinutes: number;
  price: number;
  imageUrl?: string | null;
  isActive?: boolean;
}

export function serviceCategoryLabel(service: Pick<ServiceItem, 'categoryName' | 'category'> | null | undefined): string {
  return service?.categoryName || service?.category || 'Sin categoría';
}

/* ---------- Live Schedules (Time Slots + STOMP) ---------- */
export const SLOT_STATUSES = ['AVAILABLE', 'BOOKED', 'BLOCKED'] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];

export interface TimeSlot {
  id: number;
  specialistId: string;
  specialistName: string;
  slotDate: string;  // YYYY-MM-DD
  startTime: string; // HH:MM or HH:MM:SS
  endTime: string;   // HH:MM or HH:MM:SS
  status: SlotStatus;
}

export interface CreateSlotInput {
  slotDate: string;
  startTime: string;
  endTime: string;
}

export type SlotEventType = 'CREATED' | 'BOOKED' | 'RELEASED' | 'BLOCKED' | 'UNBLOCKED';

export interface SlotStatusChangedEvent {
  slotId: number;
  specialistId: string;
  specialistName: string;
  slotDate: string;
  startTime: string;
  endTime: string;
  status: SlotStatus;
  eventType: SlotEventType;
  occurredAt: string;
}

/* ---------- Appointments & Payments ---------- */
export const APPOINTMENT_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const PAYMENT_STATUSES = ['UNPAID', 'PAID', 'REFUNDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface Appointment {
  id: number;
  bookingCode: string;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  paidAt: string | null;
  priceAtBooking: number;
  notes: string | null;
  createdAt: string;
  clientId: number;
  clientFullName: string;
  clientAddress: string;
  clientEmail: string;
  clientPhone: string;
  specialistId: string;
  specialistName: string;
  specialistSpecialty: string;
  serviceId: number;
  serviceName: string;
  serviceDurationMinutes: number;
  timeSlotId: number;
  slotDate: string;  // YYYY-MM-DD
  startTime: string; // HH:MM:SS
  endTime: string;   // HH:MM:SS
}

export interface CreateAppointmentRequest {
  serviceId: number;
  timeSlotId: number;
  notes?: string;
}

export function isAppointmentStatus(value: string): value is AppointmentStatus {
  return (APPOINTMENT_STATUSES as readonly string[]).includes(value);
}

export function isPaymentStatus(value: string): value is PaymentStatus {
  return (PAYMENT_STATUSES as readonly string[]).includes(value);
}

/* ---------- Retail Catalog Products, Brands & Categories ---------- */
export interface CatalogBrand {
  id: number;
  name: string;
  isActive?: boolean;
  active?: boolean;
}

export interface SaveCatalogBrandRequest {
  name: string;
}

export interface CatalogCategory {
  id: number;
  name: string;
  imageUrl?: string | null;
  isActive?: boolean;
  active?: boolean;
}

export interface SaveCatalogCategoryRequest {
  name: string;
  imageUrl?: string | null;
}

export interface SkuPayload {
  skuCode: string;
  presentationName: string;
  currentPrice: number;
}

export interface CatalogProduct {
  id: number;
  name: string;
  brandName?: string;
  brandId?: number;
  baseDescription?: string;
  startingPrice?: number;
  isActive?: boolean;
  active?: boolean;
}

export interface CreateCatalogProductRequest {
  brandId: number;
  name: string;
  baseDescription: string;
  categoryIds: number[];
  skus: SkuPayload[];
}
