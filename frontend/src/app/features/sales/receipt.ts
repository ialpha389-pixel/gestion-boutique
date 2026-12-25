import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { Vente } from '../../core/models/models';
import { VenteService } from '../../core/services/vente.service';
import { DateFrPipe } from '../../shared/pipes/date-fr.pipe';
import { FcPipe } from '../../shared/pipes/fc.pipe';

@Component({
  selector: 'app-receipt',
  imports: [RouterLink, DateFrPipe, FcPipe],
  template: `
    @if (chargement()) {
      <div class="loading">Chargement du reçu…</div>
    } @else if (vente(); as v) {
      <div class="page-header no-print">
        <div>
          <h1>Reçu de vente</h1>
          <p>Ticket #{{ numero(v.id) }}</p>
        </div>
        <div class="actions">
          <button type="button" class="btn btn-primary" (click)="imprimer()">
            Imprimer
          </button>
          <a routerLink="/ventes/liste" class="btn btn-secondary">Retour</a>
        </div>
      </div>

      <section class="recu">
        <header class="recu-entete">
          <div class="recu-logo">GB</div>
          <div>
            <h2>GestionBoutique</h2>
            <p>Kinshasa, RDC</p>
            <p>Devise : franc congolais (FC)</p>
          </div>
        </header>

        <div class="recu-meta">
          <div><span>Ticket</span><strong>#{{ numero(v.id) }}</strong></div>
          <div><span>Date</span><strong>{{ v.date_vente | dateFr }}</strong></div>
          <div><span>Vendeur</span><strong>{{ v.utilisateur_nom }}</strong></div>
          <div>
            <span>Statut</span>
            <strong>{{ v.statut_libelle }}</strong>
          </div>
        </div>

        <table class="recu-table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Qté</th>
              <th>Prix unitaire</th>
              <th>Sous-total</th>
            </tr>
          </thead>
          <tbody>
            @for (ligne of v.lignes; track ligne.id) {
              <tr>
                <td>{{ ligne.produit_nom }}</td>
                <td>{{ ligne.quantite }}</td>
                <td>{{ ligne.prix_unitaire | fc }}</td>
                <td>{{ ligne.sous_total | fc }}</td>
              </tr>
            }
          </tbody>
        </table>

        <div class="recu-total">
          <span>Total</span>
          <strong>{{ v.total | fc }}</strong>
        </div>

        @if (v.paiement; as paiement) {
          <div class="recu-paiement">
            <div><span>Mode de paiement</span><strong>{{ paiement.mode_paiement_libelle }}</strong></div>
            <div><span>Montant reçu</span><strong>{{ paiement.montant | fc }}</strong></div>
            <div><span>Monnaie rendue</span><strong>{{ (Number(paiement.montant) - Number(v.total)) | fc }}</strong></div>
          </div>
        }

        <footer class="recu-pied">
          Merci pour votre achat !
        </footer>
      </section>
    } @else {
      <div class="card">
        <p class="muted">Vente introuvable.</p>
        <a routerLink="/ventes/liste" class="btn btn-secondary">Retour aux ventes</a>
      </div>
    }
  `,
})
export class Receipt implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(VenteService);

  protected readonly vente = signal<Vente | null>(null);
  protected readonly chargement = signal(true);
  protected readonly Number = Number;

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.chargement.set(false);
      return;
    }
    this.service.obtenirVente(id).subscribe({
      next: (vente) => {
        this.vente.set(vente);
        this.chargement.set(false);
      },
      error: () => this.chargement.set(false),
    });
  }

  protected numero(id: number): string {
    return id.toString().padStart(6, '0');
  }

  protected imprimer(): void {
    window.print();
  }
}
