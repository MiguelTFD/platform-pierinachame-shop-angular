import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guards';
import { SiteLayoutComponent } from './layout/site-layout/site-layout.component';
import { ConfirmationComponent } from './pages/confirmation/confirmation.component';
import { ContactComponent } from './pages/contact/contact.component';
import { HomeComponent } from './pages/home/home.component';
import { LoginComponent } from './pages/login/login.component';

export const routes: Routes = [
  {
    path: '',
    component: SiteLayoutComponent,
    children: [
      { path: '', component: HomeComponent, title: 'Beauty Studio · Pierina Chame · Satipo' },
      { path: 'contacto', component: ContactComponent, title: 'Contacto · Beauty Studio · Pierina Chame' },
      { path: 'confirmacion', component: ConfirmationComponent, title: 'Cita solicitada · Beauty Studio · Pierina Chame' }
    ]
  },
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [guestGuard],
    title: 'Ingresar · Pierina Chame Beauty Studio'
  },
  {
    path: 'panel',
    loadComponent: () => import('./pages/panel/panel.component').then((m) => m.PanelComponent),
    canActivate: [authGuard]
  },
  { path: '**', redirectTo: '' }
];
