import { Role, RoleConfig } from '../core/models';

export const COMMISSION_RATE = 0.4;

/* ---------- Panel sidebar navigation by role ---------- */
export const ROLES: Record<Role, RoleConfig> = {
  admin: {
    label: 'Administradora',
    groups: [
      {
        title: 'Principal',
        items: [
          { id: 'dashboard', icon: 'fa-table-columns', label: 'Dashboard' },
          { id: 'agenda', icon: 'fa-calendar-days', label: 'Horarios y agenda' },
          { id: 'appointments', icon: 'fa-clock', label: 'Citas' },
        ],
      },
      {
        title: 'Operación',
        items: [
          { id: 'cash-register', icon: 'fa-wallet', label: 'Pagos y solicitudes' },
          { id: 'reports', icon: 'fa-chart-simple', label: 'Reportes' },
        ],
      },
      {
        title: 'Negocio',
        items: [
          { id: 'inventory', icon: 'fa-box-open', label: 'Catálogo de productos' },
          { id: 'services', icon: 'fa-scissors', label: 'Servicios' },
          { id: 'service-categories', icon: 'fa-layer-group', label: 'Categorías de servicios' },
          { id: 'categories', icon: 'fa-tags', label: 'Asignar especialistas' },
          { id: 'professionals', icon: 'fa-user-check', label: 'Especialistas' },
        ],
      },
      {
        title: 'Administrativo',
        items: [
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
          { id: 'agenda', icon: 'fa-clock', label: 'Mis horarios' },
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
