import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Paginated, Utilisateur } from '../models/models';
import { ApiService, Filtres } from './api.service';

@Injectable({ providedIn: 'root' })
export class UtilisateurService {
  private readonly api = inject(ApiService);

  lister(filtres: Filtres = {}): Observable<Paginated<Utilisateur>> {
    return this.api.get<Paginated<Utilisateur>>('accounts/users/', filtres);
  }

  creer(data: unknown): Observable<Utilisateur> {
    return this.api.post<Utilisateur>('accounts/users/', data);
  }

  modifier(id: number, data: unknown): Observable<Utilisateur> {
    return this.api.patch<Utilisateur>(`accounts/users/${id}/`, data);
  }

  activer(id: number): Observable<Utilisateur> {
    return this.api.post<Utilisateur>(`accounts/users/${id}/activer/`, {});
  }

  desactiver(id: number): Observable<Utilisateur> {
    return this.api.post<Utilisateur>(`accounts/users/${id}/desactiver/`, {});
  }
}
