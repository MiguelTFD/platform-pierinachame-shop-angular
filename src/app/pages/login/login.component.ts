import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { getApiErrorMessage } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';

/** Login screen supporting both Staff (Keycloak) and Client JWT authentication. */
@Component({
  standalone: true,
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  host: { class: 'portal' },
  templateUrl: './login.component.html'
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly year = new Date().getFullYear();
  protected readonly loginMode = signal<'staff' | 'client'>('staff');

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)]],
    password: ['', Validators.required],
    remember: [true],
  });

  protected readonly showPassword = signal(false);
  protected readonly showHelp = signal(false);
  protected readonly submitted = signal(false);
  protected readonly loading = signal(false);
  protected readonly entering = signal(false);
  protected readonly generalError = signal('');

  private readonly emailInput = viewChild.required<ElementRef<HTMLInputElement>>('emailInput');
  private readonly passwordInput = viewChild.required<ElementRef<HTMLInputElement>>('passwordInput');

  constructor() {
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.generalError.set(''));
  }

  protected setMode(mode: 'staff' | 'client'): void {
    this.loginMode.set(mode);
    this.generalError.set('');
  }

  protected emailError(): string {
    const control = this.form.controls.email;
    if (!this.submitted() || !control.errors) return '';
    return control.errors['required'] ? 'Escribe tu correo.' : 'Revisa el correo: falta el @ o el dominio.';
  }

  protected passwordError(): string {
    const control = this.form.controls.password;
    return this.submitted() && control.errors ? 'Escribe tu contraseña.' : '';
  }

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
    this.passwordInput().nativeElement.focus();
  }

  protected async submit(): Promise<void> {
    this.submitted.set(true);
    this.generalError.set('');

    if (this.form.invalid) {
      (this.form.controls.email.invalid ? this.emailInput() : this.passwordInput()).nativeElement.focus();
      return;
    }

    const { email, password, remember } = this.form.getRawValue();
    this.loading.set(true);

    try {
      if (this.loginMode() === 'staff') {
        await this.auth.loginStaff(email, password, remember);
        this.entering.set(true);
        await this.router.navigateByUrl('/panel');
      } else {
        await this.auth.loginClient(email, password, remember);
        this.entering.set(true);
        await this.router.navigate(['/'], { fragment: 'reservar' });
      }
    } catch (error) {
      this.loading.set(false);
      this.generalError.set(
        getApiErrorMessage(error, 'El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.'),
      );
      this.passwordInput().nativeElement.select();
    }
  }
}
