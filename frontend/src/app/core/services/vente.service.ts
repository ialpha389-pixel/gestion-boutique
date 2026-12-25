import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  ModePaiement,
  Paginated,
  Paiement,
  SessionCaisse,
  Vente,
} from '../models/models';
import { ApiService, Filtres } from './api.service';

export interface LigneTicket {
  produit: number;
  quantite: number;
}

@Injectable({ providedIn: 'root' })
export class VenteService {
  private readonly api = inject(ApiService);

  listerVentes(filtres: Filtres = {}): Observable<Paginated<Vente>> {
    return this.api.get<Paginated<Vente>>('sales/ventes/', filtres);
  }

  obtenirVente(id: number): Observable<Vente> {
    return this.api.get<Vente>(`sales/ventes/${id}/`);
  }

  creerVente(lignes: LigneTicket[]): Observable<Vente> {
    return this.api.post<Vente>('sales/ventes/', { lignes });
  }

  validerVente(
    id: number,
    data: { mode_paiement: ModePaiement; montant_paye: number },
  ): Observable<Vente> {
    return this.api.post<Vente>(`sales/ventes/${id}/valider/`, data);
  }

  annulerVente(id: number): Observable<Vente> {
    return this.api.post<Vente>(`sales/ventes/${id}/annuler/`, {});
  }

  recu(id: number): Observable<Vente> {
    return this.api.get<Vente>(`sales/ventes/${id}/recu/`);
  }

  listerPaiements(filtres: Filtres = {}): Observable<Paginated<Paiement>> {
    return this.api.get<Paginated<Paiement>>('sales/paiements/', filtres);
  }

  caisseCourante(): Observable<SessionCaisse | null> {
    return this.api.get<SessionCaisse | null>('sales/caisses/courante/');
  }

  listerCaisses(filtres: Filtres = {}): Observable<Paginated<SessionCaisse>> {
    return this.api.get<Paginated<SessionCaisse>>('sales/caisses/', filtres);
  }

  ouvrirCaisse(montantInitial: number): Observable<SessionCaisse> {
    return this.api.post<SessionCaisse>('sales/caisses/ouvrir/', {
      montant_initial: montantInitial,
    });
  }

  cloturerCaisse(id: number, montantFinal: number): Observable<SessionCaisse> {
    return this.api.post<SessionCaisse>(`sales/caisses/${id}/cloturer/`, {
      montant_final: montantFinal,
    });
  }
}
