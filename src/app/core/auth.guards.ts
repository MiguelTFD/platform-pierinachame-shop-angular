import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Protects /panel: redirects unauthenticated users to /login */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);

  if (auth.isLogged() === false) {
    return inject(Router).createUrlTree(['/login']);
  }

  return true;
};

/** Protects /login: redirects authenticated users directly to /panel */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);

  if (auth.isLogged() === true) {
    return inject(Router).createUrlTree(['/panel']);
  }

  return true;
};
