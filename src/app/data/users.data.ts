import { Product, Professional, Role, RoleConfig, ServiceItem, User } from '../core/models';

export const DEFAULT_CATEGORIES: string[] = [
  'Manos y pies', 'Cejas', 'Labios', 'Pestañas', 'Cabello', 'Rostro y maquillaje',
];

export const COMMISSION_RATE = 0.4;

export const DEFAULT_PROFESSIONALS: Professional[] = [
  {
    id: 'PRO-1', name: 'Rosa Medina', specialty: 'Manicurista',
    categories: ['Manos y pies'], photo: '', phone: '900000001', active: true,
  },
  {
    id: 'PRO-2', name: 'Marisol Díaz', specialty: 'Micropigmentadora',
    categories: ['Cejas', 'Labios'], photo: '', phone: '900000002', active: true,
  },
  {
    id: 'PRO-3', name: 'Lucía Paredes', specialty: 'Lashista y maquilladora',
    categories: ['Pestañas', 'Rostro y maquillaje'], photo: '', phone: '900000003', active: true,
  },
  {
    id: 'PRO-4', name: 'Carla Rojas', specialty: 'Estilista',
    categories: ['Cabello', 'Rostro y maquillaje'], photo: '', phone: '900000004', active: true,
  },
];

/* ---------- Default panel accounts ---------- */
export const DEFAULT_USERS: User[] = [
  { email: 'admin@pierinachame.com', password: 'Admin2026!', name: 'Pierina Chame', role: 'admin', professionalId: '' },
  { email: 'manicurista@pierinachame.com', password: 'Manicurista2026!', name: 'Rosa Medina', role: 'professional', professionalId: 'PRO-1' },
  { email: 'cejas@pierinachame.com', password: 'Cejas2026!', name: 'Marisol Díaz', role: 'professional', professionalId: 'PRO-2' },
  { email: 'lashista@pierinachame.com', password: 'Lashista2026!', name: 'Lucía Paredes', role: 'professional', professionalId: 'PRO-3' },
  { email: 'estilista@pierinachame.com', password: 'Estilista2026!', name: 'Carla Rojas', role: 'professional', professionalId: 'PRO-4' },
];

/* ---------- Role menus ---------- */
export const ROLES: Record<Role, RoleConfig> = {
  admin: {
    label: 'Administradora',
    groups: [
      {
        title: 'Principal',
        items: [
          { id: 'dashboard', icon: 'fa-table-columns', label: 'Dashboard' },
          { id: 'agenda', icon: 'fa-calendar-days', label: 'Agenda' },
          { id: 'appointments', icon: 'fa-clock', label: 'Citas' },
        ],
      },
      {
        title: 'Operación',
        items: [
          { id: 'cash-register', icon: 'fa-wallet', label: 'Caja y pagos' },
          { id: 'inventory', icon: 'fa-box-open', label: 'Inventario' },
          { id: 'reports', icon: 'fa-chart-simple', label: 'Reportes' },
        ],
      },
      {
        title: 'Mantenimiento',
        items: [
          { id: 'services', icon: 'fa-scissors', label: 'Servicios' },
          { id: 'categories', icon: 'fa-tags', label: 'Categorías' },
          { id: 'professionals', icon: 'fa-user-check', label: 'Profesionales' },
          { id: 'clients', icon: 'fa-user-group', label: 'Clientas' },
          { id: 'users', icon: 'fa-shield-halved', label: 'Usuarios y roles' },
        ],
      },
    ],
  },
  professional: {
    label: 'Profesional',
    groups: [
      {
        title: 'Mi trabajo',
        items: [
          { id: 'dashboard', icon: 'fa-calendar-days', label: 'Mi agenda' },
          { id: 'my-clients', icon: 'fa-user-group', label: 'Mis clientas' },
          { id: 'my-services', icon: 'fa-scissors', label: 'Mis servicios' },
          { id: 'commissions', icon: 'fa-wallet', label: 'Mis comisiones' },
        ],
      },
      {
        title: 'Cuenta',
        items: [
          { id: 'profile', icon: 'fa-user-check', label: 'Mi perfil' },
        ],
      },
    ],
  },
};

let serviceCounter = 0;
const createService = (name: string, category: string, duration: number, price: number): ServiceItem => ({
  id: 'SRV-' + String(++serviceCounter).padStart(3, '0'),
  name,
  category,
  duration,
  price,
  description: '',
  active: true,
});

export const DEFAULT_SERVICES: ServiceItem[] = [
  createService('Manicure', 'Manos y pies', 45, 35),
  createService('Pedicure', 'Manos y pies', 60, 45),
  createService('Uñas acrílicas', 'Manos y pies', 120, 90),
  createService('Microshading de cejas', 'Cejas', 150, 350),
  createService('Powder brows', 'Cejas', 150, 380),
  createService('Micropigmentación de cejas', 'Cejas', 150, 350),
  createService('Laminado de cejas', 'Cejas', 45, 70),
  createService('Micropigmentación de labios', 'Labios', 150, 400),
  createService('Neutralización de labios', 'Labios', 150, 420),
  createService('Delineado permanente', 'Labios', 90, 250),
  createService('Efecto foxy eyes', 'Pestañas', 90, 150),
  createService('Lifting de pestañas', 'Pestañas', 60, 90),
  createService('Lifting coreano', 'Pestañas', 75, 110),
  createService('Keratina', 'Cabello', 150, 220),
  createService('Botox capilar', 'Cabello', 120, 180),
  createService('Color + hidratación (tinte, balayage)', 'Cabello', 180, 250),
  createService('Peinados', 'Cabello', 60, 80),
  createService('Tratamientos faciales', 'Rostro y maquillaje', 60, 120),
  createService('Maquillaje profesional', 'Rostro y maquillaje', 75, 150),
  createService('Looks para eventos', 'Rostro y maquillaje', 90, 200),
];

export const DEFAULT_PRODUCTS: Product[] = [
  { id: 'PRD-001', name: 'Esmalte semipermanente', brand: 'OPI', category: 'Manos y pies', price: 35, stock: 24, minStock: 10 },
  { id: 'PRD-002', name: 'Removedor de esmalte', brand: 'Cutex', category: 'Manos y pies', price: 15, stock: 6, minStock: 8 },
  { id: 'PRD-003', name: 'Pigmento para cejas', brand: 'PhiBrows', category: 'Cejas', price: 120, stock: 5, minStock: 4 },
  { id: 'PRD-004', name: 'Pigmento para labios', brand: 'PhiBrows', category: 'Labios', price: 130, stock: 2, minStock: 3 },
  { id: 'PRD-005', name: 'Kit lifting de pestañas', brand: 'Iconsign', category: 'Pestañas', price: 95, stock: 7, minStock: 3 },
  { id: 'PRD-006', name: 'Keratina 1 L', brand: 'Inoar', category: 'Cabello', price: 180, stock: 4, minStock: 2 },
  { id: 'PRD-007', name: 'Botox capilar 500 g', brand: 'Kativa', category: 'Cabello', price: 140, stock: 1, minStock: 2 },
  { id: 'PRD-008', name: 'Base de maquillaje', brand: 'MAC', category: 'Rostro y maquillaje', price: 160, stock: 9, minStock: 3 },
];

export const DEMO_CLIENTS: { name: string; phone: string }[] = [
  { name: 'Andrea Molina', phone: '951234870' },
  { name: 'Carolina Ríos', phone: '962845113' },
  { name: 'Valeria López', phone: '973158642' },
  { name: 'Karen Salas', phone: '984267351' },
  { name: 'Lucía Pérez', phone: '945318276' },
  { name: 'Mariela Torres', phone: '936472915' },
  { name: 'Ana Gutiérrez', phone: '927583164' },
  { name: 'Fiorella Quispe', phone: '918694253' },
];
