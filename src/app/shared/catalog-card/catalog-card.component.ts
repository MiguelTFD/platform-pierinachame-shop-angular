import { Component, EventEmitter, Input, Output } from '@angular/core';
import { formatCurrency, getInitials } from '../../core/format';

/* tarjeta para un servicio o una categoría, se llena desde un @for (◕‿◕) */
@Component({
  standalone: true,
  selector: 'app-catalog-card',
  templateUrl: './catalog-card.component.html',
  styleUrl: './catalog-card.component.css'
})
export class CatalogCardComponent {
  @Input({ required: true }) name = '';
  @Input() eyebrow = '';
  @Input() imageUrl = '';
  @Input() duration: number | null = null;
  @Input() price: number | null = null;
  @Input() selected = false;
  @Output() readonly pick = new EventEmitter<void>();

  protected readonly formatCurrency = formatCurrency;

  protected get initials(): string {
    return getInitials(this.name);
  }
}
