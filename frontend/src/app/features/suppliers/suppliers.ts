import { Component, OnInit, inject, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { Fournisseur, Produit } from '../../core/models/models';
import { CatalogueService } from '../../core/services/catalogue.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { NotificationService } from '../../core/services/notification.service';
import { ModalComponent } from '../../shared/components/modal';
import { PaginationComponent } from '../../shared/components/pagination';
import { FcPipe } from '../../shared/pipes/fc.pipe';

@Component({
  selector: 'app-suppliers',
  imports: [ReactiveFormsModule, ModalComponent, PaginationComponent, FcPipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Fournisseurs</h1>
        <p>Gérez vos partenaires d'approvisionnement.</p>
      </div>
      <button type="button" class="btn btn-primary" (click)="ouvrirCreation()">
        + Nouveau fournisseur
      </button>
    </div>

    <section class="card">
      <div class="toolbar">
        <input
          type="search"
          placeholder="Rechercher un fournisseur…"
          (input)="rechercher($event)"
        />
      </div>

      @if (chargement()) {
        <div class="loading">Chargement…</div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Contact</th>
                <th>Email</th>
                <th>Téléphone</th>
                <th>Produits</th>
                <th>Statut</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (fournisseur of fournisseurs(); track fournisseur.id) {
                <tr>
                  <td>{{ fournisseur.nom }}</td>
                  <td>{{ fournisseur.contact || '—' }}</td>
                  <td>{{ fournisseur.email || '—' }}</td>
                  <td>{{ fournisseur.telephone || '—' }}</td>
                  <td>{{ fournisseur.nb_produits }}</td>
                  <td>
                    <span class="badge" [class.badge-succes]="fournisseur.actif" [class.badge-erreur]="!fournisseur.actif">
                      {{ fournisseur.actif ? 'Actif' : 'Inactif' }}
                    </span>
                  </td>
                  <td class="actions">
                    <button type="button" class="btn btn-secondary btn-sm" (click)="voirProduits(fournisseur)">
                      Produits
                    </button>
                    <button type="button" class="btn btn-secondary btn-sm" (click)="ouvrirEdition(fournisseur)">
                      Modifier
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm"
                      [class.btn-danger]="fournisseur.actif"
                      [class.btn-primary]="!fournisseur.actif"
                      (click)="basculerStatut(fournisseur)"
                    >
                      {{ fournisseur.actif ? 'Désactiver' : 'Activer' }}
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="muted">Aucun fournisseur trouvé.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination [count]="count()" [page]="page()" (changer)="changerPage($event)" />
      }
    </section>

    <app-modal
      [titre]="'Produits de ' + (fournisseurSelectionne()?.nom ?? '')"
      [ouvert]="modalProduits()"
      (fermer)="modalProduits.set(false)"
    >
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Produit</th>
              <th>Prix</th>
              <th>Stock</th>
            </tr>
          </thead>
          <tbody>
            @for (produit of produitsAssocies(); track produit.id) {
              <tr>
                <td>{{ produit.nom }}</td>
                <td>{{ produit.prix | fc }}</td>
                <td>{{ produit.quantite_stock }}</td>
              </tr>
            } @empty {
              <tr><td colspan="3" class="muted">Aucun produit associé.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </app-modal>

    <app-modal
      [titre]="enEdition() ? 'Modifier le fournisseur' : 'Nouveau fournisseur'"
      [ouvert]="modalOuvert()"
      (fermer)="modalOuvert.set(false)"
    >
      <form [formGroup]="form" (ngSubmit)="enregistrer()">
        <div class="form-grid">
          <div class="field">
            <label for="nom">Nom *</label>
            <input id="nom" type="text" formControlName="nom" />
            @if (form.controls.nom.touched && form.controls.nom.invalid) {
              <small class="champ-erreur">Le nom est obligatoire.</small>
            }
          </div>
          <div class="field">
            <label for="contact">Contact</label>
            <input id="contact" type="text" formControlName="contact" />
          </div>
          <div class="field">
            <label for="email">Email</label>
            <input id="email" type="email" formControlName="email" />
          </div>
          <div class="field">
            <label for="telephone">Téléphone</label>
            <input id="telephone" type="text" formControlName="telephone" />
          </div>
          <div class="field span-2">
            <label for="adresse">Adresse</label>
            <input id="adresse" type="text" formControlName="adresse" />
          </div>
        </div>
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
export class Suppliers implements OnInit {
  private readonly service = inject(CatalogueService);
  private readonly confirm = inject(ConfirmService);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly fournisseurs = signal<Fournisseur[]>([]);
  protected readonly count = signal(0);
  protected readonly page = signal(1);
  protected readonly recherche = signal('');
  protected readonly chargement = signal(false);
  protected readonly modalOuvert = signal(false);
  protected readonly enEdition = signal<Fournisseur | null>(null);
  protected readonly modalProduits = signal(false);
  protected readonly fournisseurSelectionne = signal<Fournisseur | null>(null);
  protected readonly produitsAssocies = signal<Produit[]>([]);

  protected readonly form = this.fb.group({
    nom: ['', Validators.required],
    contact: [''],
    email: [''],
    telephone: [''],
    adresse: [''],
  });

  ngOnInit(): void {
    this.charger();
  }

  protected charger(): void {
    this.chargement.set(true);
    this.service
      .listerFournisseurs({ search: this.recherche(), page: this.page() })
      .subscribe({
        next: (reponse) => {
          this.fournisseurs.set(reponse.results);
          this.count.set(reponse.count);
          this.chargement.set(false);
        },
        error: () => this.chargement.set(false),
      });
  }

  protected rechercher(event: Event): void {
    this.recherche.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.charger();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.charger();
  }

  protected ouvrirCreation(): void {
    this.enEdition.set(null);
    this.form.reset({ nom: '', contact: '', email: '', telephone: '', adresse: '' });
    this.modalOuvert.set(true);
  }

  protected ouvrirEdition(fournisseur: Fournisseur): void {
    this.enEdition.set(fournisseur);
    this.form.setValue({
      nom: fournisseur.nom,
      contact: fournisseur.contact,
      email: fournisseur.email,
      telephone: fournisseur.telephone,
      adresse: fournisseur.adresse,
    });
    this.modalOuvert.set(true);
  }

  protected enregistrer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const fournisseur = this.enEdition();
    const operation = fournisseur
      ? this.service.modifierFournisseur(fournisseur.id, this.form.getRawValue())
      : this.service.creerFournisseur(this.form.getRawValue());

    operation.subscribe({
      next: () => {
        this.notification.succes('Fournisseur enregistré.');
        this.modalOuvert.set(false);
        this.charger();
      },
    });
  }

  protected async basculerStatut(fournisseur: Fournisseur): Promise<void> {
    const confirme = await this.confirm.confirmer(
      `Voulez-vous ${fournisseur.actif ? 'désactiver' : 'activer'} « ${fournisseur.nom} » ?`,
      'Statut du fournisseur',
      fournisseur.actif ? 'Désactiver' : 'Activer',
    );
    if (!confirme) {
      return;
    }
    this.service
      .modifierFournisseur(fournisseur.id, { actif: !fournisseur.actif })
      .subscribe({
        next: () => {
          this.notification.succes('Statut mis à jour.');
          this.charger();
        },
      });
  }

  protected voirProduits(fournisseur: Fournisseur): void {
    this.fournisseurSelectionne.set(fournisseur);
    this.service
      .listerProduits({ fournisseur: fournisseur.id, page_size: 100 })
      .subscribe({
        next: (reponse) => {
          this.produitsAssocies.set(reponse.results);
          this.modalProduits.set(true);
        },
      });
  }
}
