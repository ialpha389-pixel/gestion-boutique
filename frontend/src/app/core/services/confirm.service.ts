import { Injectable, signal } from '@angular/core';

export interface EtatConfirmation {
  titre: string;
  message: string;
  libelleConfirmer: string;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly _etat = signal<EtatConfirmation | null>(null);
  readonly etat = this._etat.asReadonly();
  private resolveur: ((valeur: boolean) => void) | null = null;

  confirmer(
    message: string,
    titre = 'Confirmation',
    libelleConfirmer = 'Confirmer',
  ): Promise<boolean> {
    this._etat.set({ titre, message, libelleConfirmer });
    return new Promise<boolean>((resolve) => {
      this.resolveur = resolve;
    });
  }

  repondre(valeur: boolean): void {
    this._etat.set(null);
    this.resolveur?.(valeur);
    this.resolveur = null;
  }
}
