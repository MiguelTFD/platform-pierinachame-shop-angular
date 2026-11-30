import { Component, afterNextRender, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  standalone: true,
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`
})
export class AppComponent {
  private readonly auth = inject(AuthService);

  constructor() {
    afterNextRender(() => {
      void this.auth.refreshSessionIfNeeded();
    });
  }
}
