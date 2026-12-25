import { Pipe, PipeTransform } from '@angular/core';

/** Formate une date ISO en français : 20/12/2026 14:30. */
@Pipe({ name: 'dateFr' })
export class DateFrPipe implements PipeTransform {
  transform(
    value: string | Date | null | undefined,
    avecHeure = true,
  ): string {
    if (!value) {
      return '—';
    }
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '—';
    }
    const options: Intl.DateTimeFormatOptions = avecHeure
      ? { dateStyle: 'short', timeStyle: 'short' }
      : { dateStyle: 'short' };
    return new Intl.DateTimeFormat('fr-FR', options).format(date);
  }
}
