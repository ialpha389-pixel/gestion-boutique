import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Alerte, Paginated } from '../models/models';
import { ApiService, Filtres } from './api.service';

export interface ReponseAssistant {
  reponse: string;
}

@Injectable({ providedIn: 'root' })
export class AlerteService {
  private readonly api = inject(ApiService);

  listerAlertes(filtres: Filtres = {}): Observable<Paginated<Alerte>> {
    return this.api.get<Paginated<Alerte>>('alerts/alertes/', filtres);
  }

  resoudre(id: number): Observable<Alerte> {
    return this.api.post<Alerte>(`alerts/alertes/${id}/resoudre/`, {});
  }

  generer(): Observable<{ detail: string; alertes: Alerte[] }> {
    return this.api.post<{ detail: string; alertes: Alerte[] }>(
      'alerts/alertes/generer/',
      {},
    );
  }

  demanderAssistant(question: string): Observable<ReponseAssistant> {
    return this.api.post<ReponseAssistant>('alerts/assistant/', { question });
  }
}
