import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  Categorie,
  Fournisseur,
  Paginated,
  Produit,
} from '../models/models';
import { ApiService, Filtres } from './api.service';

@Injectable({ providedIn: 'root' })
export class CatalogueService {
  private readonly api = inject(ApiService);

  // Catégories
  listerCategories(filtres: Filtres = {}): Observable<Paginated<Categorie>> {
    return this.api.get<Paginated<Categorie>>('catalog/categories/', filtres);
  }

  creerCategorie(data: unknown): Observable<Categorie> {
    return this.api.post<Categorie>('catalog/categories/', data);
  }

  modifierCategorie(id: number, data: unknown): Observable<Categorie> {
    return this.api.patch<Categorie>(`catalog/categories/${id}/`, data);
  }

  supprimerCategorie(id: number): Observable<void> {
    return this.api.delete(`catalog/categories/${id}/`);
  }

  // Fournisseurs
  listerFournisseurs(filtres: Filtres = {}): Observable<Paginated<Fournisseur>> {
    return this.api.get<Paginated<Fournisseur>>('catalog/fournisseurs/', filtres);
  }

  creerFournisseur(data: unknown): Observable<Fournisseur> {
    return this.api.post<Fournisseur>('catalog/fournisseurs/', data);
  }

  modifierFournisseur(id: number, data: unknown): Observable<Fournisseur> {
    return this.api.patch<Fournisseur>(`catalog/fournisseurs/${id}/`, data);
  }

  supprimerFournisseur(id: number): Observable<void> {
    return this.api.delete(`catalog/fournisseurs/${id}/`);
  }

  // Produits
  listerProduits(filtres: Filtres = {}): Observable<Paginated<Produit>> {
    return this.api.get<Paginated<Produit>>('catalog/produits/', filtres);
  }

  obtenirProduit(id: number): Observable<Produit> {
    return this.api.get<Produit>(`catalog/produits/${id}/`);
  }

  creerProduit(data: unknown): Observable<Produit> {
    return this.api.post<Produit>('catalog/produits/', data);
  }

  modifierProduit(id: number, data: unknown): Observable<Produit> {
    return this.api.patch<Produit>(`catalog/produits/${id}/`, data);
  }

  supprimerProduit(id: number): Observable<void> {
    return this.api.delete(`catalog/produits/${id}/`);
  }

  archiverProduit(id: number): Observable<Produit> {
    return this.api.post<Produit>(`catalog/produits/${id}/archiver/`, {});
  }

  reactiverProduit(id: number): Observable<Produit> {
    return this.api.post<Produit>(`catalog/produits/${id}/reactiver/`, {});
  }
}
