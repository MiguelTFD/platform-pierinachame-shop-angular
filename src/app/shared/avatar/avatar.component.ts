import { Component, Input } from '@angular/core';
import { getInitials } from '../../core/format';

/**
 * Circular avatar. Displays initials when no photo is set.
 */
@Component({
  standalone: true,
  selector: 'app-avatar',
  template: `
    @if (photo) {
      <img [src]="photo" [alt]="'Foto de ' + name" [style.width.px]="size" [style.height.px]="size">
    } @else {
      <span [style.width.px]="size" [style.height.px]="size" [style.font-size.px]="size * 0.36"
            [attr.aria-label]="name">{{ initials }}</span>
    }
  `,
  styles: [`
    :host { display: inline-flex; flex: none; }
    img, span { border-radius: 50%; object-fit: cover; display: grid; place-items: center; }
    span {
      background: linear-gradient(135deg, #F6AFAF, #E8D5C4);
      color: #4A3B32; font-family: 'Cormorant Garamond', serif; font-weight: 600; letter-spacing: .02em;
    }
    img { box-shadow: 0 0 0 2px #fff; }
  `]
})
export class AvatarComponent {
  @Input({ required: true }) name = '';
  @Input() photo = '';
  @Input() size = 44;

  get initials(): string {
    return getInitials(this.name);
  }
}
