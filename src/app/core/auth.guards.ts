import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Protects /panel: redirects unauthenticated or non-staff users to /login. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);

  if (!auth.isStaffLogged()) {
    return inject(Router).createUrlTree(['/login']);
  }

  return true;
};

/** Protects /login: redirects already signed-in staff directly to /panel. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);

  if (auth.isStaffLogged()) {
    return inject(Router).createUrlTree(['/panel']);
  }

  return true;
};
