import { Injectable, signal } from '@angular/core';

export type TypeToast = 'succes' | 'erreur' | 'info';

export interface Toast {
  id: number;
  message: string;
  type: TypeToast;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private compteur = 0;
  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();

  succes(message: string): void {
    this.ajouter(message, 'succes');
  }

  erreur(message: string): void {
    this.ajouter(message, 'erreur');
  }

  info(message: string): void {
    this.ajouter(message, 'info');
  }

  fermer(id: number): void {
    this._toasts.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  private ajouter(message: string, type: TypeToast): void {
    const id = ++this.compteur;
    this._toasts.update((toasts) => [...toasts, { id, message, type }]);
    setTimeout(() => this.fermer(id), 4500);
  }
}
