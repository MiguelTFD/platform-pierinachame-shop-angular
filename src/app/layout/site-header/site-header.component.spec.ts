import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SiteHeaderComponent } from './site-header.component';

describe('SiteHeaderComponent', () => {
  it('removes menu-open from body if destroyed while menu is open', () => {
    TestBed.configureTestingModule({
      imports: [SiteHeaderComponent],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(SiteHeaderComponent);
    const doc = TestBed.inject(DOCUMENT);
    fixture.detectChanges();

    const toggle = fixture.nativeElement.querySelector('.burger') as HTMLButtonElement | null;
    if (toggle) {
      toggle.click();
      fixture.detectChanges();
      expect(doc.body.classList.contains('menu-open')).toBeTrue();
    } else {
      doc.body.classList.add('menu-open');
    }

    fixture.destroy();
    expect(doc.body.classList.contains('menu-open')).toBeFalse();
  });
});
