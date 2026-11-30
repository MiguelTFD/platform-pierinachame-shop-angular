import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';

/**
 * Reusable side drawer with content projection.
 * The footer submit button triggers the form matching `formId`.
 */
@Component({
  standalone: true,
  selector: 'app-drawer',
  template: `
    <div class="drawer-bg" [class.open]="open" (click)="close.emit()"></div>
    <aside class="drawer" [class.open]="open" [attr.aria-hidden]="!open" [attr.inert]="open ? null : ''">
      <div class="drawer-head">
        <h2>{{ title }}</h2>
        <button class="icon-btn" type="button" aria-label="Cerrar" (click)="close.emit()">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </div>
      <ng-content />
      <div class="drawer-foot">
        <button type="button" class="btn-sm btn-ghost" (click)="close.emit()">Cancelar</button>
        @if (formId) {
          <button type="submit" [attr.form]="formId" class="btn-sm">{{ saveLabel }}</button>
        }
      </div>
    </aside>
  `
})
export class DrawerComponent {
  @Input() open = false;
  @Input() title = '';
  @Input() formId = '';
  @Input() saveLabel = 'Guardar';
  @Output() close = new EventEmitter<void>();

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.open) this.close.emit();
  }
}
