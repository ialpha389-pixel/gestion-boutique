import { Component, OnInit, inject, signal } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { DemandeReassort, Produit } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { CatalogueService } from '../../core/services/catalogue.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { NotificationService } from '../../core/services/notification.service';
import { StockService } from '../../core/services/stock.service';
import { ModalComponent } from '../../shared/components/modal';
import { PaginationComponent } from '../../shared/components/pagination';
import { DateFrPipe } from '../../shared/pipes/date-fr.pipe';

@Component({
  selector: 'app-reassort',
  imports: [ReactiveFormsModule, ModalComponent, PaginationComponent, DateFrPipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Demandes de réassort</h1>
        <p>Signalez un besoin de réapprovisionnement.</p>
      </div>
      <button type="button" class="btn btn-primary" (click)="ouvrirCreation()">
        + Nouvelle demande
      </button>
    </div>

    <section class="card">
      <div class="toolbar">
        <select (change)="filtrerStatut($event)">
          <option value="">Toutes les demandes</option>
          <option value="EN_ATTENTE">En attente</option>
          <option value="VALIDEE">Validées</option>
          <option value="REFUSEE">Refusées</option>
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
                <th>Demandeur</th>
                <th>Date</th>
                <th>Quantité souhaitée</th>
                <th>Statut</th>
                @if (auth.estAdmin()) {
                  <th class="actions-col">Actions</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (demande of demandes(); track demande.id) {
                <tr>
                  <td>{{ demande.produit_nom }}</td>
                  <td>{{ demande.utilisateur_nom }}</td>
                  <td>{{ demande.date_demande | dateFr }}</td>
                  <td>{{ demande.quantite_souhaitee }}</td>
                  <td>
                    <span
                      class="badge"
                      [class.badge-info]="demande.statut === 'EN_ATTENTE'"
                      [class.badge-succes]="demande.statut === 'VALIDEE'"
                      [class.badge-erreur]="demande.statut === 'REFUSEE'"
                    >
                      {{ demande.statut_libelle }}
                    </span>
                  </td>
                  @if (auth.estAdmin()) {
                    <td class="actions">
                      @if (demande.statut === 'EN_ATTENTE') {
                        <button type="button" class="btn btn-primary btn-sm" (click)="valider(demande)">
                          Valider
                        </button>
                        <button type="button" class="btn btn-danger btn-sm" (click)="refuser(demande)">
                          Refuser
                        </button>
                      }
                    </td>
                  }
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="auth.estAdmin() ? 6 : 5" class="muted">
                    Aucune demande.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination [count]="count()" [page]="page()" (changer)="changerPage($event)" />
      }
    </section>

    <app-modal titre="Nouvelle demande de réassort" [ouvert]="modalOuvert()" (fermer)="modalOuvert.set(false)">
      <form [formGroup]="form" (ngSubmit)="creer()">
        <div class="field">
          <label for="produit">Produit *</label>
          <select id="produit" formControlName="produit">
            <option [ngValue]="null">Choisir un produit…</option>
            @for (produit of produits(); track produit.id) {
              <option [ngValue]="produit.id">
                {{ produit.nom }} (stock {{ produit.quantite_stock }})
              </option>
            }
          </select>
        </div>
        <div class="field">
          <label for="quantite">Quantité souhaitée *</label>
          <input id="quantite" type="number" min="1" formControlName="quantite_souhaitee" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" (click)="modalOuvert.set(false)">
            Annuler
          </button>
          <button type="submit" class="btn btn-primary">Envoyer la demande</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class Reassort implements OnInit {
  private readonly service = inject(StockService);
  private readonly catalogue = inject(CatalogueService);
  private readonly confirm = inject(ConfirmService);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(FormBuilder);
  protected readonly auth = inject(AuthService);

  protected readonly demandes = signal<DemandeReassort[]>([]);
  protected readonly produits = signal<Produit[]>([]);
  protected readonly count = signal(0);
  protected readonly page = signal(1);
  protected readonly chargement = signal(false);
  protected readonly modalOuvert = signal(false);
  private readonly statut = signal('');

  protected readonly form = this.fb.group({
    produit: [null as number | null, Validators.required],
    quantite_souhaitee: [1, [Validators.required, Validators.min(1)]],
  });

  ngOnInit(): void {
    this.charger();
    this.catalogue.listerProduits({ page_size: 100, actif: 'true' }).subscribe({
      next: (reponse) => this.produits.set(reponse.results),
    });
  }

  protected charger(): void {
    this.chargement.set(true);
    this.service
      .listerDemandes({ statut: this.statut(), page: this.page() })
      .subscribe({
        next: (reponse) => {
          this.demandes.set(reponse.results);
          this.count.set(reponse.count);
          this.chargement.set(false);
        },
        error: () => this.chargement.set(false),
      });
  }

  protected filtrerStatut(event: Event): void {
    this.statut.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.charger();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.charger();
  }

  protected ouvrirCreation(): void {
    this.form.reset({ produit: null, quantite_souhaitee: 1 });
    this.modalOuvert.set(true);
  }

  protected creer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { produit, quantite_souhaitee } = this.form.getRawValue();
    if (!produit) {
      return;
    }
    this.service
      .creerDemande({ produit, quantite_souhaitee: quantite_souhaitee ?? 1 })
      .subscribe({
        next: () => {
          this.notification.succes('Demande envoyée.');
          this.modalOuvert.set(false);
          this.charger();
        },
      });
  }

  protected async valider(demande: DemandeReassort): Promise<void> {
    const confirme = await this.confirm.confirmer(
      `Valider la demande de ${demande.quantite_souhaitee} × ${demande.produit_nom} ? Le stock ne sera pas modifié automatiquement.`,
      'Validation de la demande',
      'Valider',
    );
    if (!confirme) {
      return;
    }
    this.service.validerDemande(demande.id).subscribe({
      next: () => {
        this.notification.succes('Demande validée.');
        this.charger();
      },
    });
  }

  protected async refuser(demande: DemandeReassort): Promise<void> {
    const confirme = await this.confirm.confirmer(
      `Refuser la demande de ${demande.quantite_souhaitee} × ${demande.produit_nom} ?`,
      'Refus de la demande',
      'Refuser',
    );
    if (!confirme) {
      return;
    }
    this.service.refuserDemande(demande.id).subscribe({
      next: () => {
        this.notification.succes('Demande refusée.');
        this.charger();
      },
    });
  }
}
