import { Component, OnInit, inject, signal } from '@angular/core';

import {
  InventaireSession,
  LigneInventaire,
  Produit,
} from '../../core/models/models';
import { CatalogueService } from '../../core/services/catalogue.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { NotificationService } from '../../core/services/notification.service';
import { StockService } from '../../core/services/stock.service';
import { ModalComponent } from '../../shared/components/modal';
import { PaginationComponent } from '../../shared/components/pagination';
import { DateFrPipe } from '../../shared/pipes/date-fr.pipe';

@Component({
  selector: 'app-inventories',
  imports: [ModalComponent, PaginationComponent, DateFrPipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Inventaires</h1>
        <p>Comptage physique et ajustement du stock.</p>
      </div>
      <button type="button" class="btn btn-primary" (click)="ouvrirDemarrage()">
        + Démarrer un inventaire
      </button>
    </div>

    <section class="card">
      @if (chargement()) {
        <div class="loading">Chargement…</div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>N°</th>
                <th>Début</th>
                <th>Responsable</th>
                <th>Produits</th>
                <th>Comptés</th>
                <th>Statut</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (session of sessions(); track session.id) {
                <tr>
                  <td>#{{ session.id }}</td>
                  <td>{{ session.date_debut | dateFr }}</td>
                  <td>{{ session.utilisateur_nom }}</td>
                  <td>{{ session.nb_produits }}</td>
                  <td>{{ session.nb_comptes }}</td>
                  <td>
                    <span class="badge" [class.badge-succes]="session.cloturee" [class.badge-info]="!session.cloturee">
                      {{ session.cloturee ? 'Clôturé' : 'En cours' }}
                    </span>
                  </td>
                  <td class="actions">
                    <button type="button" class="btn btn-secondary btn-sm" (click)="voir(session)">
                      Ouvrir
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="muted">Aucun inventaire enregistré.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination [count]="count()" [page]="page()" (changer)="changerPage($event)" />
      }
    </section>

    @if (sessionActive(); as session) {
      <section class="card">
        <div class="card-header">
          <div>
            <h2>Inventaire #{{ session.id }}</h2>
            <p class="muted">
              Démarré le {{ session.date_debut | dateFr }} par
              {{ session.utilisateur_nom }}
              @if (session.commentaire) {
                — {{ session.commentaire }}
              }
            </p>
          </div>
          @if (!session.cloturee) {
            <button type="button" class="btn btn-danger" (click)="cloturer(session)">
              Clôturer l'inventaire
            </button>
          }
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Produit</th>
                <th>Stock théorique</th>
                <th>Quantité physique</th>
                <th>Écart</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (ligne of session.lignes; track ligne.id) {
                <tr>
                  <td>{{ ligne.produit_nom }}</td>
                  <td>{{ ligne.quantite_theorique }}</td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      class="input-compact"
                      [value]="ligne.quantite_physique ?? ''"
                      [disabled]="session.cloturee"
                      #quantite
                    />
                  </td>
                  <td>
                    @if (ligne.ecart !== null) {
                      <span
                        class="badge"
                        [class.badge-succes]="ligne.ecart === 0"
                        [class.badge-erreur]="ligne.ecart < 0"
                        [class.badge-alerte]="ligne.ecart > 0"
                      >
                        {{ ligne.ecart > 0 ? '+' : '' }}{{ ligne.ecart }}
                      </span>
                    } @else {
                      <span class="muted">Non compté</span>
                    }
                  </td>
                  <td>
                    @if (!session.cloturee) {
                      <button
                        type="button"
                        class="btn btn-secondary btn-sm"
                        (click)="enregistrerComptage(ligne, quantite.value)"
                      >
                        Enregistrer
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <app-modal
      titre="Démarrer un inventaire"
      [ouvert]="modalDemarrage()"
      (fermer)="modalDemarrage.set(false)"
    >
      <p class="muted">
        Sélectionnez les produits à compter. Si aucun produit n'est coché,
        tous les produits actifs seront inclus.
      </p>
      <div class="checkbox-list">
        @for (produit of produits(); track produit.id) {
          <label>
            <input type="checkbox" (change)="basculerProduit(produit.id, $event)" />
            {{ produit.nom }}
            <small class="muted">(stock {{ produit.quantite_stock }})</small>
          </label>
        }
      </div>
      <div class="field">
        <label for="commentaire">Commentaire</label>
        <input id="commentaire" type="text" #commentaire placeholder="Inventaire mensuel…" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" (click)="modalDemarrage.set(false)">
          Annuler
        </button>
        <button type="button" class="btn btn-primary" (click)="demarrer(commentaire.value)">
          Démarrer
        </button>
      </div>
    </app-modal>
  `,
})
export class Inventories implements OnInit {
  private readonly service = inject(StockService);
  private readonly catalogue = inject(CatalogueService);
  private readonly confirm = inject(ConfirmService);
  private readonly notification = inject(NotificationService);

  protected readonly sessions = signal<InventaireSession[]>([]);
  protected readonly produits = signal<Produit[]>([]);
  protected readonly sessionActive = signal<InventaireSession | null>(null);
  protected readonly produitsSelectionnes = signal<number[]>([]);
  protected readonly count = signal(0);
  protected readonly page = signal(1);
  protected readonly chargement = signal(false);
  protected readonly modalDemarrage = signal(false);
  private selectionId: number | null = null;

  ngOnInit(): void {
    this.charger();
    this.catalogue.listerProduits({ page_size: 100, actif: 'true' }).subscribe({
      next: (reponse) => this.produits.set(reponse.results),
    });
  }

  protected charger(): void {
    this.chargement.set(true);
    this.service.listerInventaires({ page: this.page() }).subscribe({
      next: (reponse) => {
        this.sessions.set(reponse.results);
        this.count.set(reponse.count);
        this.sessionActive.set(
          reponse.results.find((session) => session.id === this.selectionId) ??
            null,
        );
        this.chargement.set(false);
      },
      error: () => this.chargement.set(false),
    });
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.charger();
  }

  protected voir(session: InventaireSession): void {
    this.selectionId = session.id;
    this.sessionActive.set(session);
  }

  protected ouvrirDemarrage(): void {
    this.produitsSelectionnes.set([]);
    this.modalDemarrage.set(true);
  }

  protected basculerProduit(id: number, event: Event): void {
    const coche = (event.target as HTMLInputElement).checked;
    this.produitsSelectionnes.update((ids) =>
      coche ? [...ids, id] : ids.filter((valeur) => valeur !== id),
    );
  }

  protected demarrer(commentaire: string): void {
    const produits = this.produitsSelectionnes();
    this.service
      .demarrerInventaire({
        produits: produits.length ? produits : undefined,
        commentaire,
      })
      .subscribe({
        next: (session) => {
          this.notification.succes('Inventaire démarré.');
          this.modalDemarrage.set(false);
          this.selectionId = session.id;
          this.charger();
        },
      });
  }

  protected enregistrerComptage(
    ligne: LigneInventaire,
    valeur: string,
  ): void {
    const quantite = Number(valeur);
    if (!Number.isFinite(quantite) || quantite < 0) {
      this.notification.erreur('Saisissez une quantité valide.');
      return;
    }
    const session = this.sessionActive();
    if (!session) {
      return;
    }
    this.service
      .enregistrerComptage(session.id, {
        produit: ligne.produit,
        quantite_physique: quantite,
      })
      .subscribe({
        next: () => {
          this.notification.succes('Comptage enregistré.');
          this.charger();
        },
      });
  }

  protected async cloturer(session: InventaireSession): Promise<void> {
    const confirme = await this.confirm.confirmer(
      `Clôturer l'inventaire #${session.id} ? Les écarts seront appliqués au stock.`,
      'Clôture d\'inventaire',
      'Clôturer',
    );
    if (!confirme) {
      return;
    }
    this.service.cloturerInventaire(session.id).subscribe({
      next: () => {
        this.notification.succes('Inventaire clôturé et stock ajusté.');
        this.charger();
      },
    });
  }
}
