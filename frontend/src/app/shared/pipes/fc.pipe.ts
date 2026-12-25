import { Pipe, PipeTransform } from '@angular/core';

import { Montant } from '../../core/models/models';

/** Affiche un montant en francs congolais : 12 500 FC. */
@Pipe({ name: 'fc' })
export class FcPipe implements PipeTransform {
  transform(value: Montant | null | undefined): string {
    const nombre = Number(value ?? 0);
    const montant = Number.isFinite(nombre) ? nombre : 0;
    return `${new Intl.NumberFormat('fr-FR', {
      maximumFractionDigits: 2,
    }).format(montant)} FC`;
  }
}
