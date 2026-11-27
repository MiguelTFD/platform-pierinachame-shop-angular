import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmacionComponent } from './confirmacion.component';

describe('ConfirmacionComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('pcCitas.v1', JSON.stringify([]));
  });

  it('oculta el enlace de WhatsApp cuando no existe una cita registrada', () => {
    TestBed.configureTestingModule({
      imports: [ConfirmacionComponent],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(ConfirmacionComponent);
    fixture.detectChanges();

    const enlaces = Array.from(fixture.nativeElement.querySelectorAll('a')) as HTMLAnchorElement[];
    const linkWhatsapp = enlaces.find((a) => a.textContent?.includes('Confirmar por WhatsApp'));
    expect(linkWhatsapp).toBeUndefined();
  });
});
