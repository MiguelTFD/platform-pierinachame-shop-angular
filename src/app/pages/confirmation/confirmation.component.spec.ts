import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationComponent } from './confirmation.component';

describe('ConfirmationComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('pcAppointments.v2', JSON.stringify([]));
  });

  it('hides the WhatsApp link when no appointment is stored', () => {
    TestBed.configureTestingModule({
      imports: [ConfirmationComponent],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(ConfirmationComponent);
    fixture.detectChanges();

    const links = Array.from(fixture.nativeElement.querySelectorAll('a')) as HTMLAnchorElement[];
    const whatsappLink = links.find((anchor) => anchor.textContent?.includes('Confirmar por WhatsApp'));
    expect(whatsappLink).toBeUndefined();
  });
});
