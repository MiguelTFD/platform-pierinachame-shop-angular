import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from './api.config';
import { AuthTokenService } from './auth-token.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const tokenService = inject(AuthTokenService);
  const isApiRequest = request.url.startsWith(API_BASE_URL);
  const isAuthEndpoint = request.url.includes('/api/v1/auth/login') || request.url.includes('/api/v1/auth/register');

  let outgoing = request;
  const token = tokenService.accessToken;
  if (isApiRequest && !isAuthEndpoint && token && !request.headers.has('Authorization')) {
    outgoing = request.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
  }

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && isApiRequest && !isAuthEndpoint) {
        tokenService.clear();
      }
      return throwError(() => error);
    }),
  );
};
