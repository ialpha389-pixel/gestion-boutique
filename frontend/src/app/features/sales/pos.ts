import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { switchMap, catchError, of, throwError } from 'rxjs';

import { ModePaiement, Produit, SessionCaisse } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { CatalogueService } from '../../core/services/catalogue.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { NotificationService } from '../../core/services/notification.service';
import { VenteService } from '../../core/services/vente.service';
import { ModalComponent } from '../../shared/components/modal';
import { FcPipe } from '../../shared/pipes/fc.pipe';

interface LigneTicket {
  produit: Produit;
  quantite: number;
}

@Component({
  selector: 'app-pos',
  imports: [ReactiveFormsModule, RouterLink, ModalComponent, FcPipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Nouvelle vente</h1>
        <p>Recherchez un produit et composez le ticket.</p>
      </div>
      <a routerLink="/ventes/liste" class="btn btn-secondary">Mes ventes</a>
    </div>

    <div class="pos-grid">
      <section class="card">
        <div class="toolbar">
          <input
            type="search"
            placeholder="Rechercher un produit par nom ou catégorie…"
            (input)="rechercher($event)"
          />
        </div>
        <div class="produit-grid">
          @for (produit of produitsFiltres(); track produit.id) {
            <button
              type="button"
              class="produit-carte"
              [disabled]="produit.quantite_stock <= 0"
              (click)="ajouter(produit)"
            >
              <strong>{{ produit.nom }}</strong>
              <span class="prix">{{ produit.prix | fc }}</span>
              <small>
                {{ produit.categorie_nom }} · stock {{ produit.quantite_stock }}
              </small>
            </button>
          } @empty {
            <p class="muted">Aucun produit disponible.</p>
          }
        </div>
      </section>

      <aside class="card ticket">
        <div class="card-header">
          <h2>Ticket</h2>
          @if (caisse(); as session) {
            <span class="badge badge-succes">Caisse ouverte</span>
          } @else {
            <span class="badge badge-erreur">Caisse fermée</span>
          }
        </div>

        @if (!caisse()) {
          <div class="encart-erreur">
            @if (auth.estAdmin()) {
              Aucune caisse ouverte pour vous. Vous pouvez continuer, mais
              ouvrez une caisse pour suivre vos encaissements.
            } @else {
              Vous devez <a routerLink="/caisse">ouvrir une caisse</a> avant de
              vendre.
            }
          </div>
        }

        <div class="ticket-lignes">
          @for (ligne of ticket(); track ligne.produit.id) {
            <div class="ticket-ligne">
              <div class="ticket-infos">
                <strong>{{ ligne.produit.nom }}</strong>
                <small>{{ ligne.produit.prix | fc }} × {{ ligne.quantite }}</small>
              </div>
              <div class="qte-actions">
                <button type="button" class="icon-btn" (click)="changerQuantite(ligne, -1)">
                  −
                </button>
                <span>{{ ligne.quantite }}</span>
                <button
                  type="button"
                  class="icon-btn"
                  [disabled]="ligne.quantite >= ligne.produit.quantite_stock"
                  (click)="changerQuantite(ligne, 1)"
                >
                  +
                </button>
                <button type="button" class="icon-btn danger" (click)="retirer(ligne)">
                  ✕
                </button>
              </div>
              <strong>{{ sousTotal(ligne) | fc }}</strong>
            </div>
          } @empty {
            <p class="muted">Le ticket est vide. Ajoutez un produit.</p>
          }
        </div>

        <div class="ticket-total">
          <span>Total</span>
          <strong>{{ total() | fc }}</strong>
        </div>

        <div class="ticket-actions">
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="!ticket().length"
            (click)="annulerTicket()"
          >
            Annuler
          </button>
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="!ticket().length"
            (click)="ouvrirPaiement()"
          >
            Valider la vente
          </button>
        </div>
      </aside>
    </div>

    <app-modal
      titre="Encaissement"
      [ouvert]="modalPaiement()"
      (fermer)="modalPaiement.set(false)"
    >
      <form [formGroup]="paiementForm" (ngSubmit)="valider()">
        <div class="recap-total">
          <span>Total à payer</span>
          <strong>{{ total() | fc }}</strong>
        </div>
        <div class="field">
          <label for="mode">Mode de paiement *</label>
          <select id="mode" formControlName="mode_paiement">
            <option value="ESPECES">Espèces</option>
            <option value="MOBILE_MONEY">Mobile Money</option>
            <option value="CARTE_BANCAIRE">Carte bancaire</option>
          </select>
        </div>
        <div class="field">
          <label for="montant">Montant reçu (FC) *</label>
          <input id="montant" type="number" min="0" step="0.01" formControlName="montant_paye" />
          @if (montantRecu() >= total()) {
            <small class="muted">
              Monnaie à rendre : {{ (montantRecu() - total()) | fc }}
            </small>
          } @else {
            <small class="champ-erreur">Montant insuffisant.</small>
          }
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" (click)="modalPaiement.set(false)">
            Annuler
          </button>
          <button
            type="submit"
            class="btn btn-primary"
            [disabled]="paiementForm.invalid || montantRecu() < total() || enCours()"
          >
            {{ enCours() ? 'Validation…' : 'Confirmer et encaisser' }}
          </button>
        </div>
      </form>
    </app-modal>
  `,
})
export class Pos implements OnInit {
  private readonly catalogue = inject(CatalogueService);
  private readonly ventes = inject(VenteService);
  private readonly confirm = inject(ConfirmService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  protected readonly auth = inject(AuthService);
  protected readonly produits = signal<Produit[]>([]);
  protected readonly recherche = signal('');
  protected readonly ticket = signal<LigneTicket[]>([]);
  protected readonly caisse = signal<SessionCaisse | null>(null);
  protected readonly modalPaiement = signal(false);
  protected readonly enCours = signal(false);

  protected readonly produitsFiltres = computed(() => {
    const recherche = this.recherche().toLowerCase();
    return this.produits().filter(
      (produit) =>
        produit.nom.toLowerCase().includes(recherche) ||
        produit.categorie_nom.toLowerCase().includes(recherche),
    );
  });

  protected readonly total = computed(() =>
    this.ticket().reduce(
      (somme, ligne) => somme + Number(ligne.produit.prix) * ligne.quantite,
      0,
    ),
  );

  protected readonly paiementForm = this.fb.group({
    mode_paiement: ['ESPECES' as ModePaiement, Validators.required],
    montant_paye: [0, [Validators.required, Validators.min(0)]],
  });

  ngOnInit(): void {
    this.chargerProduits();
    this.chargerCaisse();
  }

  private chargerProduits(): void {
    this.catalogue.listerProduits({ page_size: 100, actif: 'true' }).subscribe({
      next: (reponse) => this.produits.set(reponse.results),
    });
  }

  private chargerCaisse(): void {
    this.ventes.caisseCourante().subscribe({
      next: (session) => this.caisse.set(session),
    });
  }

  protected rechercher(event: Event): void {
    this.recherche.set((event.target as HTMLInputElement).value);
  }

  protected ajouter(produit: Produit): void {
    if (produit.quantite_stock <= 0) {
      this.notification.erreur('Ce produit est en rupture de stock.');
      return;
    }
    const existante = this.ticket().find(
      (ligne) => ligne.produit.id === produit.id,
    );
    if (existante) {
      if (existante.quantite >= produit.quantite_stock) {
        this.notification.erreur('Stock maximum atteint pour ce produit.');
        return;
      }
      this.changerQuantite(existante, 1);
      return;
    }
    this.ticket.update((lignes) => [...lignes, { produit, quantite: 1 }]);
  }

  protected changerQuantite(ligne: LigneTicket, delta: number): void {
    const nouvelle = ligne.quantite + delta;
    if (nouvelle <= 0) {
      this.retirer(ligne);
      return;
    }
    if (nouvelle > ligne.produit.quantite_stock) {
      this.notification.erreur('Stock insuffisant pour ce produit.');
      return;
    }
    this.ticket.update((lignes) =>
      lignes.map((item) =>
        item.produit.id === ligne.produit.id
          ? { ...item, quantite: nouvelle }
          : item,
      ),
    );
  }

  protected retirer(ligne: LigneTicket): void {
    this.ticket.update((lignes) =>
      lignes.filter((item) => item.produit.id !== ligne.produit.id),
    );
  }

  protected sousTotal(ligne: LigneTicket): number {
    return Number(ligne.produit.prix) * ligne.quantite;
  }

  protected async annulerTicket(): Promise<void> {
    const confirme = await this.confirm.confirmer(
      'Vider le ticket en cours ?',
      'Annulation du ticket',
      'Vider',
    );
    if (confirme) {
      this.ticket.set([]);
    }
  }

  protected ouvrirPaiement(): void {
    if (!this.ticket().length) {
      return;
    }
    if (!this.caisse() && !this.auth.estAdmin()) {
      this.notification.erreur('Ouvrez une caisse avant de valider une vente.');
      return;
    }
    this.paiementForm.reset({
      mode_paiement: 'ESPECES',
      montant_paye: this.total(),
    });
    this.modalPaiement.set(true);
  }

  protected montantRecu(): number {
    return Number(this.paiementForm.controls.montant_paye.value ?? 0);
  }

  protected valider(): void {
    if (this.paiementForm.invalid || this.enCours()) {
      return;
    }
    this.enCours.set(true);
    const lignes = this.ticket().map((ligne) => ({
      produit: ligne.produit.id,
      quantite: ligne.quantite,
    }));
    const paiement = this.paiementForm.getRawValue();
    const modePaiement = paiement.mode_paiement ?? 'ESPECES';

    this.ventes
      .creerVente(lignes)
      .pipe(
        switchMap((vente) =>
          this.ventes
            .validerVente(vente.id, {
              mode_paiement: modePaiement,
              montant_paye: Number(paiement.montant_paye),
            })
            .pipe(
              // Si la validation échoue, le ticket EN_COURS est annulé pour
              // éviter une vente orpheline lors d'une nouvelle tentative.
              catchError((erreur: unknown) =>
                this.ventes.annulerVente(vente.id).pipe(
                  catchError(() => of(null)),
                  switchMap(() => throwError(() => erreur)),
                ),
              ),
            ),
        ),
      )
      .subscribe({
        next: (vente) => {
          this.enCours.set(false);
          this.modalPaiement.set(false);
          this.ticket.set([]);
          this.notification.succes(`Vente #${vente.id} validée.`);
          void this.router.navigate(['/ventes', vente.id, 'recu']);
        },
        error: () => {
          this.enCours.set(false);
          this.chargerProduits();
        },
      });
  }
}
