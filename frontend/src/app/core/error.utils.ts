import { HttpErrorResponse } from '@angular/common/http';

/** Transforme une erreur HTTP DRF en message lisible en français. */
export function extraireMessageErreur(error: HttpErrorResponse): string {
  const corps: unknown = error.error;

  if (typeof corps === 'string' && corps.trim()) {
    return corps;
  }

  if (corps && typeof corps === 'object') {
    const objet = corps as Record<string, unknown>;
    if (typeof objet['detail'] === 'string') {
      return objet['detail'];
    }
    const premiere = Object.entries(objet)[0];
    if (premiere) {
      const [champ, valeur] = premiere;
      const message = Array.isArray(valeur) ? valeur[0] : valeur;
      if (typeof message === 'string') {
        return champ === 'non_field_errors' ? message : `${champ} : ${message}`;
      }
    }
  }

  if (error.status === 0) {
    return 'Impossible de joindre le serveur. Vérifiez que Django est démarré.';
  }
  return `Une erreur est survenue (${error.status}).`;
}
