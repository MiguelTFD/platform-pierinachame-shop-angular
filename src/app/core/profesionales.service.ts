import { Injectable, computed } from '@angular/core';
import { Coleccion } from './coleccion';
import { Profesional } from './models';
import { PROFESIONALES_BASE } from '../data/usuarios.data';

@Injectable({ providedIn: 'root' })
export class ProfesionalesService extends Coleccion<Profesional> {
  readonly activas = computed(() => this.lista().filter((p) => p.activo));

  constructor() {
    super();
    this.iniciar('pcProfesionales.v1', PROFESIONALES_BASE);
  }

  /** Profesionales activas que atienden esa categoría ('' = todas) */
  deCategoria(categoria: string): Profesional[] {
    return this.activas().filter((p) => !categoria || p.categorias.includes(categoria));
  }

  nombre(id: string): string {
    return this.porId(id)?.nombre ?? 'Sin asignar';
  }

  siguienteId(): string {
    return this.siguienteCodigo('PRO', 1);
  }
}
