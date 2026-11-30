import { HttpErrorResponse } from '@angular/common/http';

export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  timestamp?: string;
}

/** Extracts a user-friendly Spanish message from an RFC 7807 ProblemDetail or HttpErrorResponse. */
export function getApiErrorMessage(error: unknown, fallback = 'Ocurrió un error al conectar con el servidor.'): string {
  if (!(error instanceof HttpErrorResponse)) {
    return error instanceof Error && error.message ? error.message : fallback;
  }

  if (error.status === 0) {
    return 'No se pudo conectar con el servidor. Verifica que la API esté activa.';
  }

  const problem = (typeof error.error === 'object' && error.error !== null)
    ? (error.error as ProblemDetail & { error_description?: string })
    : null;

  const type = problem?.type ?? '';

  if (type.endsWith('/errors/slot-unavailable')) {
    return 'Ese horario acaba de ocuparse o no está disponible. Elige otro, por favor.';
  }
  if (type.endsWith('/errors/conflict')) {
    return problem?.detail || 'Ya existe un registro con esos datos.';
  }
  if (type.endsWith('/errors/invalid-state')) {
    return problem?.detail || 'No se puede realizar esa acción en el estado actual.';
  }
  if (type.endsWith('/errors/unauthorized') || error.status === 401) {
    return 'El correo o la contraseña no coinciden, o tu sesión expiró.';
  }
  if (type.endsWith('/errors/forbidden') || error.status === 403) {
    return 'No tienes permisos para realizar esta acción.';
  }
  if (type.endsWith('/errors/not-found') || error.status === 404) {
    return 'No se encontró el recurso solicitado.';
  }
  if (problem?.detail) {
    return problem.detail;
  }
  if (problem?.error_description) {
    return 'El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.';
  }
  return fallback;
}
