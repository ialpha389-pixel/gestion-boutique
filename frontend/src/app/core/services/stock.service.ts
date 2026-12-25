import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  DemandeReassort,
  InventaireSession,
  LigneInventaire,
  MouvementStock,
  Paginated,
} from '../models/models';
import { ApiService, Filtres } from './api.service';

export interface MouvementPayload {
  produit: number;
  quantite: number;
  motif?: string;
}

@Injectable({ providedIn: 'root' })
export class StockService {
  private readonly api = inject(ApiService);

  listerMouvements(filtres: Filtres = {}): Observable<Paginated<MouvementStock>> {
    return this.api.get<Paginated<MouvementStock>>(
      'inventory/mouvements/',
      filtres,
    );
  }

  entree(data: MouvementPayload): Observable<MouvementStock> {
    return this.api.post<MouvementStock>('inventory/mouvements/entree/', data);
  }

  sortie(data: MouvementPayload): Observable<MouvementStock> {
    return this.api.post<MouvementStock>('inventory/mouvements/sortie/', data);
  }

  ajustement(data: MouvementPayload): Observable<MouvementStock> {
    return this.api.post<MouvementStock>(
      'inventory/mouvements/ajustement/',
      data,
    );
  }

  // Inventaires
  listerInventaires(
    filtres: Filtres = {},
  ): Observable<Paginated<InventaireSession>> {
    return this.api.get<Paginated<InventaireSession>>(
      'inventory/inventaires/',
      filtres,
    );
  }

  demarrerInventaire(data: {
    produits?: number[];
    commentaire?: string;
  }): Observable<InventaireSession> {
    return this.api.post<InventaireSession>(
      'inventory/inventaires/demarrer/',
      data,
    );
  }

  enregistrerComptage(
    sessionId: number,
    data: { produit: number; quantite_physique: number },
  ): Observable<LigneInventaire> {
    return this.api.post<LigneInventaire>(
      `inventory/inventaires/${sessionId}/comptage/`,
      data,
    );
  }

  cloturerInventaire(sessionId: number): Observable<InventaireSession> {
    return this.api.post<InventaireSession>(
      `inventory/inventaires/${sessionId}/cloturer/`,
      {},
    );
  }

  // Demandes de réassort
  listerDemandes(filtres: Filtres = {}): Observable<Paginated<DemandeReassort>> {
    return this.api.get<Paginated<DemandeReassort>>(
      'inventory/demandes/',
      filtres,
    );
  }

  creerDemande(data: {
    produit: number;
    quantite_souhaitee: number;
  }): Observable<DemandeReassort> {
    return this.api.post<DemandeReassort>('inventory/demandes/', data);
  }

  validerDemande(id: number): Observable<DemandeReassort> {
    return this.api.post<DemandeReassort>(
      `inventory/demandes/${id}/valider/`,
      {},
    );
  }

  refuserDemande(id: number): Observable<DemandeReassort> {
    return this.api.post<DemandeReassort>(
      `inventory/demandes/${id}/refuser/`,
      {},
    );
  }
}
