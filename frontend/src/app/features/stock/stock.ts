import { Component, OnInit, inject, signal } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import {
  MouvementStock,
  Produit,
  TypeMouvement,
} from '../../core/models/models';
import { CatalogueService } from '../../core/services/catalogue.service';
import { NotificationService } from '../../core/services/notification.service';
import { StockService } from '../../core/services/stock.service';
import { ModalComponent } from '../../shared/components/modal';
import { PaginationComponent } from '../../shared/components/pagination';
import { DateFrPipe } from '../../shared/pipes/date-fr.pipe';

@Component({
  selector: 'app-stock',
  imports: [ReactiveFormsModule, ModalComponent, PaginationComponent, DateFrPipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Stock</h1>
        <p>Entrées, sorties, ajustements et historique des mouvements.</p>
      </div>
      <div class="actions">
        <button type="button" class="btn btn-primary" (click)="ouvrirModal('ENTREE')">
          + Entrée
        </button>
        <button type="button" class="btn btn-secondary" (click)="ouvrirModal('SORTIE')">
          − Sortie
        </button>
        <button type="button" class="btn btn-secondary" (click)="ouvrirModal('AJUSTEMENT')">
          Ajuster
        </button>
      </div>
    </div>

    <section class="card">
      <div class="toolbar">
        <select (change)="filtrerProduit($event)">
          <option value="">Tous les produits</option>
          @for (produit of produits(); track produit.id) {
            <option [value]="produit.id">{{ produit.nom }} ({{ produit.quantite_stock }})</option>
          }
        </select>
        <select (change)="filtrerType($event)">
          <option value="">Tous les types</option>
          <option value="ENTREE">Entrées</option>
          <option value="SORTIE">Sorties</option>
          <option value="AJUSTEMENT">Ajustements</option>
        </select>
        <input type="date" (change)="filtrerDateDebut($event)" />
        <input type="date" (change)="filtrerDateFin($event)" />
      </div>

      @if (chargement()) {
        <div class="loading">Chargement…</div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Produit</th>
                <th>Type</th>
                <th>Quantité</th>
                <th>Motif</th>
                <th>Utilisateur</th>
              </tr>
            </thead>
            <tbody>
              @for (mouvement of mouvements(); track mouvement.id) {
                <tr>
                  <td>{{ mouvement.date | dateFr }}</td>
                  <td>{{ mouvement.produit_nom }}</td>
                  <td>
                    <span
                      class="badge"
                      [class.badge-succes]="mouvement.type_mouvement === 'ENTREE'"
                      [class.badge-erreur]="mouvement.type_mouvement === 'SORTIE'"
                      [class.badge-info]="mouvement.type_mouvement === 'AJUSTEMENT'"
                    >
                      {{ mouvement.type_mouvement_libelle }}
                    </span>
                  </td>
                  <td
                    [class.valeur-positive]="mouvement.quantite > 0"
                    [class.valeur-negative]="mouvement.quantite < 0"
                  >
                    {{ mouvement.quantite > 0 ? '+' : '' }}{{ mouvement.quantite }}
                  </td>
                  <td>{{ mouvement.motif || '—' }}</td>
                  <td>{{ mouvement.utilisateur_nom }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="muted">Aucun mouvement enregistré.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination [count]="count()" [page]="page()" (changer)="changerPage($event)" />
      }
    </section>

    <app-modal [titre]="titreModal()" [ouvert]="modalOuvert()" (fermer)="modalOuvert.set(false)">
      <form [formGroup]="form" (ngSubmit)="enregistrer()">
        <div class="field">
          <label for="produit">Produit *</label>
          <select id="produit" formControlName="produit">
            <option [ngValue]="null">Choisir un produit…</option>
            @for (produit of produits(); track produit.id) {
              <option [ngValue]="produit.id">
                {{ produit.nom }} — stock actuel : {{ produit.quantite_stock }}
              </option>
            }
          </select>
          @if (form.controls.produit.touched && form.controls.produit.invalid) {
            <small class="champ-erreur">Le produit est obligatoire.</small>
          }
        </div>
        <div class="field">
          <label for="quantite">
            {{ modalType() === 'AJUSTEMENT' ? 'Nouvelle quantité en stock *' : 'Quantité *' }}
          </label>
          <input id="quantite" type="number" min="0" formControlName="quantite" />
        </div>
        <div class="field">
          <label for="motif">Motif</label>
          <input id="motif" type="text" formControlName="motif" placeholder="Livraison, casse, correction…" />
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
export class Stock implements OnInit {
  private readonly service = inject(StockService);
  private readonly catalogue = inject(CatalogueService);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  protected readonly mouvements = signal<MouvementStock[]>([]);
  protected readonly produits = signal<Produit[]>([]);
  protected readonly count = signal(0);
  protected readonly page = signal(1);
  protected readonly chargement = signal(false);
  protected readonly modalOuvert = signal(false);
  protected readonly modalType = signal<TypeMouvement>('ENTREE');

  private readonly filtreProduit = signal('');
  private readonly filtreType = signal('');
  private readonly filtreDateDebut = signal('');
  private readonly filtreDateFin = signal('');

  protected readonly form = this.fb.group({
    produit: [null as number | null, Validators.required],
    quantite: [1, [Validators.required, Validators.min(0)]],
    motif: [''],
  });

  ngOnInit(): void {
    this.charger();
    this.chargerProduits();
  }

  protected charger(): void {
    this.chargement.set(true);
    this.service
      .listerMouvements({
        produit: this.filtreProduit(),
        type_mouvement: this.filtreType(),
        date_debut: this.filtreDateDebut(),
        date_fin: this.filtreDateFin(),
        page: this.page(),
      })
      .subscribe({
        next: (reponse) => {
          this.mouvements.set(reponse.results);
          this.count.set(reponse.count);
          this.chargement.set(false);
        },
        error: () => this.chargement.set(false),
      });
  }

  private chargerProduits(): void {
    this.catalogue.listerProduits({ page_size: 100, actif: 'true' }).subscribe({
      next: (reponse) => this.produits.set(reponse.results),
    });
  }

  protected filtrerProduit(event: Event): void {
    this.filtreProduit.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.charger();
  }

  protected filtrerType(event: Event): void {
    this.filtreType.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.charger();
  }

  protected filtrerDateDebut(event: Event): void {
    this.filtreDateDebut.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.charger();
  }

  protected filtrerDateFin(event: Event): void {
    this.filtreDateFin.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.charger();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.charger();
  }

  protected ouvrirModal(type: TypeMouvement): void {
    this.modalType.set(type);
    this.form.reset({ produit: null, quantite: 1, motif: '' });
    this.modalOuvert.set(true);
  }

  protected titreModal(): string {
    switch (this.modalType()) {
      case 'ENTREE':
        return "Entrée de stock";
      case 'SORTIE':
        return 'Sortie de stock';
      default:
        return "Ajustement d'inventaire";
    }
  }

  protected enregistrer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const valeurs = this.form.getRawValue();
    if (!valeurs.produit) {
      return;
    }
    const payload = {
      produit: valeurs.produit,
      quantite: valeurs.quantite ?? 0,
      motif: valeurs.motif ?? '',
    };
    const type = this.modalType();
    const operation =
      type === 'ENTREE'
        ? this.service.entree(payload)
        : type === 'SORTIE'
          ? this.service.sortie(payload)
          : this.service.ajustement(payload);

    operation.subscribe({
      next: () => {
        this.notification.succes('Mouvement de stock enregistré.');
        this.modalOuvert.set(false);
        this.charger();
        this.chargerProduits();
      },
    });
  }
}
