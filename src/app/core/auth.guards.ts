import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Protects /panel: redirects unauthenticated or non-staff users to /login (refreshing Keycloak token if expired). */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isStaffLogged()) {
    return true;
  }

  if (auth.canRefreshStaffSession()) {
    return auth.refreshSessionIfNeeded().then(() =>
      auth.isStaffLogged() ? true : router.createUrlTree(['/login']));
  }

  return router.createUrlTree(['/login']);
};

/** Protects /login: redirects already signed-in staff directly to /panel. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);

  if (auth.isStaffLogged()) {
    return inject(Router).createUrlTree(['/panel']);
  }

  return true;
};
