import { Component, OnInit, inject, signal } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { Categorie, Fournisseur, Produit } from '../../core/models/models';
import { CatalogueService } from '../../core/services/catalogue.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { NotificationService } from '../../core/services/notification.service';
import { ModalComponent } from '../../shared/components/modal';
import { PaginationComponent } from '../../shared/components/pagination';
import { FcPipe } from '../../shared/pipes/fc.pipe';

@Component({
  selector: 'app-products',
  imports: [ReactiveFormsModule, ModalComponent, PaginationComponent, FcPipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Produits</h1>
        <p>Catalogue des articles de la boutique.</p>
      </div>
      <button type="button" class="btn btn-primary" (click)="ouvrirCreation()">
        + Nouveau produit
      </button>
    </div>

    <section class="card">
      <div class="toolbar">
        <input
          type="search"
          placeholder="Rechercher un produit…"
          (input)="rechercher($event)"
        />
        <select (change)="filtrerCategorie($event)">
          <option value="">Toutes les catégories</option>
          @for (categorie of categories(); track categorie.id) {
            <option [value]="categorie.id">{{ categorie.libelle }}</option>
          }
        </select>
        <select (change)="filtrerActif($event)">
          <option value="">Tous les statuts</option>
          <option value="true">Actifs</option>
          <option value="false">Archivés</option>
        </select>
      </div>

      @if (chargement()) {
        <div class="loading">Chargement…</div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Produit</th>
                <th>Catégorie</th>
                <th>Fournisseur</th>
                <th>Prix</th>
                <th>Stock</th>
                <th>Seuil</th>
                <th>Statut</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (produit of produits(); track produit.id) {
                <tr>
                  <td>
                    <div class="produit-cellule">
                      @if (produit.image) {
                        <img [src]="produit.image" [alt]="produit.nom" class="thumb" />
                      } @else {
                        <span class="thumb thumb-placeholder">📦</span>
                      }
                      <div>
                        <strong>{{ produit.nom }}</strong>
                        @if (produit.taille) {
                          <small class="muted">Taille : {{ produit.taille }}</small>
                        }
                      </div>
                    </div>
                  </td>
                  <td>{{ produit.categorie_nom }}</td>
                  <td>{{ produit.fournisseur_nom || '—' }}</td>
                  <td>{{ produit.prix | fc }}</td>
                  <td>
                    {{ produit.quantite_stock }}
                    @if (produit.en_alerte) {
                      <span class="badge badge-alerte">Alerte</span>
                    }
                  </td>
                  <td>{{ produit.seuil_alerte }}</td>
                  <td>
                    <span
                      class="badge"
                      [class.badge-succes]="produit.actif"
                      [class.badge-erreur]="!produit.actif"
                    >
                      {{ produit.actif ? 'Actif' : 'Archivé' }}
                    </span>
                  </td>
                  <td class="actions">
                    <button type="button" class="btn btn-secondary btn-sm" (click)="ouvrirEdition(produit)">
                      Modifier
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm"
                      [class.btn-danger]="produit.actif"
                      [class.btn-primary]="!produit.actif"
                      (click)="basculerArchive(produit)"
                    >
                      {{ produit.actif ? 'Archiver' : 'Réactiver' }}
                    </button>
                    <button
                      type="button"
                      class="btn btn-danger btn-sm"
                      (click)="supprimer(produit)"
                    >
                      Supprimer
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="muted">Aucun produit trouvé.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination [count]="count()" [page]="page()" (changer)="changerPage($event)" />
      }
    </section>

    <app-modal
      [titre]="enEdition() ? 'Modifier le produit' : 'Nouveau produit'"
      [ouvert]="modalOuvert()"
      (fermer)="modalOuvert.set(false)"
    >
      <form [formGroup]="form" (ngSubmit)="enregistrer()">
        <div class="form-grid">
          <div class="field span-2">
            <label for="nom">Nom *</label>
            <input id="nom" type="text" formControlName="nom" />
            @if (form.controls.nom.touched && form.controls.nom.invalid) {
              <small class="champ-erreur">Le nom est obligatoire.</small>
            }
          </div>
          <div class="field span-2">
            <label for="description">Description</label>
            <textarea id="description" rows="3" formControlName="description"></textarea>
          </div>
          <div class="field">
            <label for="prix">Prix (FC) *</label>
            <input id="prix" type="number" min="1" step="0.01" formControlName="prix" />
            @if (form.controls.prix.touched && form.controls.prix.invalid) {
              <small class="champ-erreur">Le prix doit être supérieur à 0.</small>
            }
          </div>
          <div class="field">
            <label for="seuil_alerte">Seuil d'alerte</label>
            <input id="seuil_alerte" type="number" min="0" formControlName="seuil_alerte" />
          </div>
          @if (!enEdition()) {
            <div class="field">
              <label for="quantite_initiale">Stock initial</label>
              <input id="quantite_initiale" type="number" min="0" formControlName="quantite_initiale" />
              <small class="muted">Crée une entrée de stock tracée.</small>
            </div>
          }
          <div class="field">
            <label for="taille">Taille</label>
            <input id="taille" type="text" formControlName="taille" placeholder="M, L, XL…" />
          </div>
          <div class="field">
            <label for="categorie">Catégorie *</label>
            <select id="categorie" formControlName="categorie">
              <option [ngValue]="null">Choisir…</option>
              @for (categorie of categories(); track categorie.id) {
                <option [ngValue]="categorie.id">{{ categorie.libelle }}</option>
              }
            </select>
            @if (form.controls.categorie.touched && form.controls.categorie.invalid) {
              <small class="champ-erreur">La catégorie est obligatoire.</small>
            }
          </div>
          <div class="field">
            <label for="fournisseur">Fournisseur</label>
            <select id="fournisseur" formControlName="fournisseur">
              <option [ngValue]="null">Aucun</option>
              @for (fournisseur of fournisseurs(); track fournisseur.id) {
                <option [ngValue]="fournisseur.id">{{ fournisseur.nom }}</option>
              }
            </select>
          </div>
          <div class="field span-2">
            <label for="image">Image</label>
            <input id="image" type="file" accept="image/*" (change)="onFichier($event)" />
            @if (apercuImage()) {
              <img [src]="apercuImage()!" alt="Aperçu" class="apercu" />
            }
          </div>
        </div>
        <p class="muted">
          Le stock se gère depuis le module « Stock » afin de conserver
          l'historique des mouvements.
        </p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" (click)="modalOuvert.set(false)">
            Annuler
          </button>
          <button type="submit" class="btn btn-primary">Enregistrer</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class Products implements OnInit {
  private readonly catalogue = inject(CatalogueService);
  private readonly confirm = inject(ConfirmService);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  protected readonly produits = signal<Produit[]>([]);
  protected readonly categories = signal<Categorie[]>([]);
  protected readonly fournisseurs = signal<Fournisseur[]>([]);
  protected readonly count = signal(0);
  protected readonly page = signal(1);
  protected readonly recherche = signal('');
  protected readonly categorieFiltre = signal('');
  protected readonly actifFiltre = signal('');
  protected readonly chargement = signal(false);
  protected readonly modalOuvert = signal(false);
  protected readonly enEdition = signal<Produit | null>(null);
  protected readonly fichierImage = signal<File | null>(null);
  protected readonly apercuImage = signal<string | null>(null);

  protected readonly form = this.fb.group({
    nom: ['', Validators.required],
    description: [''],
    prix: [0, [Validators.required, Validators.min(1)]],
    seuil_alerte: [0, [Validators.min(0)]],
    quantite_initiale: [0, [Validators.min(0)]],
    taille: [''],
    categorie: [null as number | null, Validators.required],
    fournisseur: [null as number | null],
  });

  ngOnInit(): void {
    this.charger();
    this.chargerListes();
  }

  protected charger(): void {
    this.chargement.set(true);
    this.catalogue
      .listerProduits({
        search: this.recherche(),
        categorie: this.categorieFiltre(),
        actif: this.actifFiltre(),
        page: this.page(),
      })
      .subscribe({
        next: (reponse) => {
          this.produits.set(reponse.results);
          this.count.set(reponse.count);
          this.chargement.set(false);
        },
        error: () => this.chargement.set(false),
      });
  }

  private chargerListes(): void {
    this.catalogue.listerCategories({ page_size: 100 }).subscribe({
      next: (reponse) => this.categories.set(reponse.results),
    });
    this.catalogue.listerFournisseurs({ page_size: 100 }).subscribe({
      next: (reponse) => this.fournisseurs.set(reponse.results),
    });
  }

  protected rechercher(event: Event): void {
    this.recherche.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.charger();
  }

  protected filtrerCategorie(event: Event): void {
    this.categorieFiltre.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.charger();
  }

  protected filtrerActif(event: Event): void {
    this.actifFiltre.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.charger();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.charger();
  }

  protected ouvrirCreation(): void {
    this.enEdition.set(null);
    this.fichierImage.set(null);
    this.apercuImage.set(null);
    this.form.reset({
      nom: '',
      description: '',
      prix: 0,
      seuil_alerte: 0,
      quantite_initiale: 0,
      taille: '',
      categorie: null,
      fournisseur: null,
    });
    this.modalOuvert.set(true);
  }

  protected ouvrirEdition(produit: Produit): void {
    this.enEdition.set(produit);
    this.fichierImage.set(null);
    this.apercuImage.set(produit.image);
    this.form.setValue({
      nom: produit.nom,
      description: produit.description,
      prix: Number(produit.prix),
      seuil_alerte: produit.seuil_alerte,
      quantite_initiale: 0,
      taille: produit.taille,
      categorie: produit.categorie,
      fournisseur: produit.fournisseur,
    });
    this.modalOuvert.set(true);
  }

  protected onFichier(event: Event): void {
    const fichier = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.fichierImage.set(fichier);
    this.apercuImage.set(fichier ? URL.createObjectURL(fichier) : null);
  }

  protected enregistrer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const valeurs = this.form.getRawValue();
    const donnees = new FormData();
    donnees.append('nom', valeurs.nom ?? '');
    donnees.append('description', valeurs.description ?? '');
    donnees.append('prix', String(valeurs.prix ?? 0));
    donnees.append('seuil_alerte', String(valeurs.seuil_alerte ?? 0));
    donnees.append('taille', valeurs.taille ?? '');
    if (valeurs.categorie) {
      donnees.append('categorie', String(valeurs.categorie));
    }
    donnees.append(
      'fournisseur',
      valeurs.fournisseur ? String(valeurs.fournisseur) : '',
    );
    const image = this.fichierImage();
    if (image) {
      donnees.append('image', image);
    }
    if (!this.enEdition() && valeurs.quantite_initiale) {
      donnees.append('quantite_initiale', String(valeurs.quantite_initiale));
    }

    const produit = this.enEdition();
    const operation = produit
      ? this.catalogue.modifierProduit(produit.id, donnees)
      : this.catalogue.creerProduit(donnees);

    operation.subscribe({
      next: () => {
        this.notification.succes('Produit enregistré.');
        this.modalOuvert.set(false);
        this.charger();
      },
    });
  }

  protected async basculerArchive(produit: Produit): Promise<void> {
    const action = produit.actif ? 'archiver' : 'réactiver';
    const confirme = await this.confirm.confirmer(
      `Voulez-vous ${action} « ${produit.nom} » ?`,
      'Statut du produit',
      produit.actif ? 'Archiver' : 'Réactiver',
    );
    if (!confirme) {
      return;
    }
    const operation = produit.actif
      ? this.catalogue.archiverProduit(produit.id)
      : this.catalogue.reactiverProduit(produit.id);
    operation.subscribe({
      next: () => {
        this.notification.succes('Statut du produit mis à jour.');
        this.charger();
      },
    });
  }

  protected async supprimer(produit: Produit): Promise<void> {
    const confirme = await this.confirm.confirmer(
      `Supprimer définitivement « ${produit.nom} » ? Cette action est irréversible. Si le produit possède des ventes ou des mouvements de stock, archivez-le plutôt.`,
      'Suppression du produit',
      'Supprimer',
    );
    if (!confirme) {
      return;
    }
    this.catalogue.supprimerProduit(produit.id).subscribe({
      next: () => {
        this.notification.succes('Produit supprimé.');
        this.charger();
      },
    });
  }
}
