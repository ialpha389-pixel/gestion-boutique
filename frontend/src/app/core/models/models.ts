export type Montant = string | number;
export type Role = 'ADMINISTRATEUR' | 'VENDEUR';

export interface Utilisateur {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  nom_complet: string;
  email: string;
  role: Role;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface LoginResponse {
  token: string;
  utilisateur: Utilisateur;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Categorie {
  id: number;
  libelle: string;
  nb_produits: number;
}

export interface Fournisseur {
  id: number;
  nom: string;
  adresse: string;
  contact: string;
  email: string;
  telephone: string;
  actif: boolean;
  nb_produits: number;
}

export interface Produit {
  id: number;
  nom: string;
  description: string;
  prix: Montant;
  quantite_stock: number;
  seuil_alerte: number;
  taille: string;
  actif: boolean;
  image: string | null;
  categorie: number;
  categorie_nom: string;
  fournisseur: number | null;
  fournisseur_nom: string | null;
  en_alerte: boolean;
  created_at: string;
  updated_at: string;
}

export type TypeMouvement = 'ENTREE' | 'SORTIE' | 'AJUSTEMENT';

export interface MouvementStock {
  id: number;
  produit: number;
  produit_nom: string;
  utilisateur: number;
  utilisateur_nom: string;
  date: string;
  motif: string;
  quantite: number;
  type_mouvement: TypeMouvement;
  type_mouvement_libelle: string;
}

export interface LigneInventaire {
  id: number;
  produit: number;
  produit_nom: string;
  quantite_theorique: number;
  quantite_physique: number | null;
  ecart: number | null;
}

export interface InventaireSession {
  id: number;
  utilisateur: number;
  utilisateur_nom: string;
  date_debut: string;
  date_fin: string | null;
  cloturee: boolean;
  commentaire: string;
  lignes: LigneInventaire[];
  nb_produits: number;
  nb_comptes: number;
}

export type StatutDemande = 'EN_ATTENTE' | 'VALIDEE' | 'REFUSEE';

export interface DemandeReassort {
  id: number;
  produit: number;
  produit_nom: string;
  utilisateur: number;
  utilisateur_nom: string;
  date_demande: string;
  quantite_souhaitee: number;
  statut: StatutDemande;
  statut_libelle: string;
}

export interface LigneVente {
  id: number;
  produit: number;
  produit_nom: string;
  prix_unitaire: Montant;
  quantite: number;
  sous_total: Montant;
}

export type ModePaiement = 'ESPECES' | 'MOBILE_MONEY' | 'CARTE_BANCAIRE';

export interface Paiement {
  id: number;
  vente: number;
  montant: Montant;
  mode_paiement: ModePaiement;
  mode_paiement_libelle: string;
  date_paiement: string;
  vendeur_nom: string;
}

export type StatutVente = 'EN_COURS' | 'VALIDEE' | 'ANNULEE';

export interface Vente {
  id: number;
  utilisateur: number;
  utilisateur_nom: string;
  session_caisse: number | null;
  date_vente: string;
  statut: StatutVente;
  statut_libelle: string;
  total: Montant;
  lignes: LigneVente[];
  paiement: Paiement | null;
}

export interface SessionCaisse {
  id: number;
  vendeur: number;
  vendeur_nom: string;
  date_ouverture: string;
  date_cloture: string | null;
  montant_initial: Montant;
  montant_final: Montant | null;
  montant_theorique: Montant;
  ecart: Montant | null;
  statut: 'OUVERTE' | 'CLOTUREE';
  statut_libelle: string;
  nb_ventes: number;
}

export type TypeAlerte = 'STOCK_FAIBLE' | 'RUPTURE_STOCK' | 'AUTRE';
export type NiveauAlerte = 'INFO' | 'AVERTISSEMENT' | 'CRITIQUE';

export interface Alerte {
  id: number;
  produit: number;
  produit_nom: string;
  message: string;
  niveau: NiveauAlerte;
  niveau_libelle: string;
  type_alerte: TypeAlerte;
  type_alerte_libelle: string;
  resolue: boolean;
  created_at: string;
  updated_at: string;
}

export interface VenteResume {
  id: number;
  date_vente: string;
  total: Montant;
  statut: StatutVente;
  statut_libelle: string;
  vendeur: string;
}

export interface MouvementResume {
  id: number;
  produit: string;
  type_mouvement: TypeMouvement;
  quantite: number;
  date: string;
  utilisateur: string;
}

export interface TopProduit {
  produit_id: number;
  nom: string;
  quantite: number;
  chiffre_affaires: Montant;
}

export interface SerieJour {
  date: string;
  nombre: number;
  montant: Montant;
}

export interface DashboardAdmin {
  produits: number;
  categories: number;
  fournisseurs: number;
  utilisateurs_actifs: number;
  ventes_jour: number;
  ca_jour: Montant;
  valeur_stock: Montant;
  produits_alerte: number;
  dernieres_ventes: VenteResume[];
  derniers_mouvements: MouvementResume[];
  top_produits: TopProduit[];
  ventes_par_jour: SerieJour[];
}

export interface CaisseResume {
  id: number;
  date_ouverture: string;
  montant_initial: Montant;
  montant_theorique: Montant;
  statut: string;
}

export interface DashboardVendeur {
  ventes_jour: number;
  ca_jour: Montant;
  dernieres_ventes: VenteResume[];
  caisse: CaisseResume | null;
}
