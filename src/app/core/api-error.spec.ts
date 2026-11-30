import { HttpErrorResponse } from '@angular/common/http';
import { getApiErrorMessage } from './api-error';

describe('api-error', () => {
  it('maps RFC 7807 slot-unavailable errors to a clear Spanish prompt', () => {
    const err = new HttpErrorResponse({
      status: 409,
      error: {
        type: 'https://api.pierinachame.com/errors/slot-unavailable',
        status: 409,
        detail: 'Time slot 42 is already booked.',
      },
    });
    expect(getApiErrorMessage(err)).toContain('acaba de ocuparse');
  });

  it('returns ProblemDetail detail for conflict and invalid-state errors', () => {
    const err = new HttpErrorResponse({
      status: 409,
      error: {
        type: 'https://api.pierinachame.com/errors/invalid-state',
        detail: 'Cannot complete an unpaid appointment.',
      },
    });
    expect(getApiErrorMessage(err)).toBe('Cannot complete an unpaid appointment.');
  });

  it('maps offline network errors (status 0) and 401/403 responses', () => {
    expect(getApiErrorMessage(new HttpErrorResponse({ status: 0 }))).toContain('conectar con el servidor');
    expect(getApiErrorMessage(new HttpErrorResponse({ status: 401 }))).toContain('sesión expiró');
    expect(getApiErrorMessage(new HttpErrorResponse({ status: 403 }))).toContain('permisos');
  });
});
