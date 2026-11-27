import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';

const VALIDATION_DELAY_MS = 650;

/** Login screen. */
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

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)]],
    password: ['', Validators.required],
    remember: [false]
  });

  protected readonly showPassword = signal(false);
  protected readonly showHelp = signal(false);
  protected readonly submitted = signal(false);
  protected readonly loading = signal(false);
  protected readonly entering = signal(false);
  protected readonly generalError = signal('');

  private readonly emailInput = viewChild.required<ElementRef<HTMLInputElement>>('emailInput');
  private readonly passwordInput = viewChild.required<ElementRef<HTMLInputElement>>('passwordInput');
  private timerId?: ReturnType<typeof setTimeout>;

  constructor() {
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.generalError.set(''));

    this.destroyRef.onDestroy(() => clearTimeout(this.timerId));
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

  protected submit(): void {
    this.submitted.set(true);
    this.generalError.set('');

    if (this.form.invalid) {
      (this.form.controls.email.invalid ? this.emailInput() : this.passwordInput()).nativeElement.focus();
      return;
    }

    const { email, password, remember } = this.form.getRawValue();
    this.loading.set(true);

    clearTimeout(this.timerId);
    this.timerId = setTimeout(() => {
      const session = this.auth.login(email, password, remember);
      if (!session) {
        this.loading.set(false);
        this.generalError.set('El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.');
        this.passwordInput().nativeElement.select();
        return;
      }
      this.entering.set(true);
      this.router.navigateByUrl('/panel');
    }, VALIDATION_DELAY_MS);
  }
}
