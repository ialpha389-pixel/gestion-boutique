import { Component, OnInit, inject, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { Categorie } from '../../core/models/models';
import { CatalogueService } from '../../core/services/catalogue.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { NotificationService } from '../../core/services/notification.service';
import { ModalComponent } from '../../shared/components/modal';
import { PaginationComponent } from '../../shared/components/pagination';

@Component({
  selector: 'app-categories',
  imports: [ReactiveFormsModule, ModalComponent, PaginationComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Catégories</h1>
        <p>Organisez votre catalogue par familles de produits.</p>
      </div>
      <button type="button" class="btn btn-primary" (click)="ouvrirCreation()">
        + Nouvelle catégorie
      </button>
    </div>

    <section class="card">
      <div class="toolbar">
        <input
          type="search"
          placeholder="Rechercher une catégorie…"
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
                <th>Libellé</th>
                <th>Produits</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (categorie of categories(); track categorie.id) {
                <tr>
                  <td>{{ categorie.libelle }}</td>
                  <td>{{ categorie.nb_produits }}</td>
                  <td class="actions">
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm"
                      (click)="ouvrirEdition(categorie)"
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      class="btn btn-danger btn-sm"
                      (click)="supprimer(categorie)"
                    >
                      Supprimer
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="3" class="muted">Aucune catégorie trouvée.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [count]="count()"
          [page]="page()"
          (changer)="changerPage($event)"
        />
      }
    </section>

    <app-modal
      [titre]="enEdition() ? 'Modifier la catégorie' : 'Nouvelle catégorie'"
      [ouvert]="modalOuvert()"
      (fermer)="modalOuvert.set(false)"
    >
      <form [formGroup]="form" (ngSubmit)="enregistrer()">
        <div class="field">
          <label for="libelle">Libellé *</label>
          <input id="libelle" type="text" formControlName="libelle" />
          @if (form.controls.libelle.touched && form.controls.libelle.invalid) {
            <small class="champ-erreur">Le libellé est obligatoire.</small>
          }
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
export class Categories implements OnInit {
  private readonly service = inject(CatalogueService);
  private readonly confirm = inject(ConfirmService);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly categories = signal<Categorie[]>([]);
  protected readonly count = signal(0);
  protected readonly page = signal(1);
  protected readonly recherche = signal('');
  protected readonly chargement = signal(false);
  protected readonly modalOuvert = signal(false);
  protected readonly enEdition = signal<Categorie | null>(null);

  protected readonly form = this.fb.group({
    libelle: ['', Validators.required],
  });

  ngOnInit(): void {
    this.charger();
  }

  protected charger(): void {
    this.chargement.set(true);
    this.service
      .listerCategories({ search: this.recherche(), page: this.page() })
      .subscribe({
        next: (reponse) => {
          this.categories.set(reponse.results);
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
    this.form.reset({ libelle: '' });
    this.modalOuvert.set(true);
  }

  protected ouvrirEdition(categorie: Categorie): void {
    this.enEdition.set(categorie);
    this.form.setValue({ libelle: categorie.libelle });
    this.modalOuvert.set(true);
  }

  protected enregistrer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const categorie = this.enEdition();
    const operation = categorie
      ? this.service.modifierCategorie(categorie.id, this.form.getRawValue())
      : this.service.creerCategorie(this.form.getRawValue());

    operation.subscribe({
      next: () => {
        this.notification.succes('Catégorie enregistrée.');
        this.modalOuvert.set(false);
        this.charger();
      },
    });
  }

  protected async supprimer(categorie: Categorie): Promise<void> {
    const confirme = await this.confirm.confirmer(
      `Supprimer la catégorie « ${categorie.libelle} » ?`,
      'Suppression',
      'Supprimer',
    );
    if (!confirme) {
      return;
    }
    this.service.supprimerCategorie(categorie.id).subscribe({
      next: () => {
        this.notification.succes('Catégorie supprimée.');
        this.charger();
      },
    });
  }
}
