import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Vente } from '../../core/models/models';
import { ConfirmService } from '../../core/services/confirm.service';
import { NotificationService } from '../../core/services/notification.service';
import { VenteService } from '../../core/services/vente.service';
import { PaginationComponent } from '../../shared/components/pagination';
import { DateFrPipe } from '../../shared/pipes/date-fr.pipe';
import { FcPipe } from '../../shared/pipes/fc.pipe';

@Component({
  selector: 'app-sales-list',
  imports: [RouterLink, PaginationComponent, DateFrPipe, FcPipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Ventes</h1>
        <p>Historique des tickets et des encaissements.</p>
      </div>
      <a routerLink="/ventes" class="btn btn-primary">+ Nouvelle vente</a>
    </div>

    <section class="card">
      <div class="toolbar">
        <select (change)="filtrerStatut($event)">
          <option value="">Tous les statuts</option>
          <option value="EN_COURS">En cours</option>
          <option value="VALIDEE">Validées</option>
          <option value="ANNULEE">Annulées</option>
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
                <th>N°</th>
                <th>Date</th>
                <th>Vendeur</th>
                <th>Articles</th>
                <th>Total</th>
                <th>Paiement</th>
                <th>Statut</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (vente of ventes(); track vente.id) {
                <tr>
                  <td>#{{ vente.id }}</td>
                  <td>{{ vente.date_vente | dateFr }}</td>
                  <td>{{ vente.utilisateur_nom }}</td>
                  <td>{{ vente.lignes.length }}</td>
                  <td>{{ vente.total | fc }}</td>
                  <td>{{ vente.paiement?.mode_paiement_libelle || '—' }}</td>
                  <td>
                    <span
                      class="badge"
                      [class.badge-succes]="vente.statut === 'VALIDEE'"
                      [class.badge-erreur]="vente.statut === 'ANNULEE'"
                      [class.badge-info]="vente.statut === 'EN_COURS'"
                    >
                      {{ vente.statut_libelle }}
                    </span>
                  </td>
                  <td class="actions">
                    <a [routerLink]="['/ventes', vente.id, 'recu']" class="btn btn-secondary btn-sm">
                      Reçu
                    </a>
                    @if (vente.statut !== 'ANNULEE') {
                      <button type="button" class="btn btn-danger btn-sm" (click)="annuler(vente)">
                        Annuler
                      </button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="muted">Aucune vente trouvée.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination [count]="count()" [page]="page()" (changer)="changerPage($event)" />
      }
    </section>
  `,
})
export class SalesList implements OnInit {
  private readonly service = inject(VenteService);
  private readonly confirm = inject(ConfirmService);
  private readonly notification = inject(NotificationService);

  protected readonly ventes = signal<Vente[]>([]);
  protected readonly count = signal(0);
  protected readonly page = signal(1);
  protected readonly chargement = signal(false);
  private readonly statut = signal('');
  private readonly dateDebut = signal('');
  private readonly dateFin = signal('');

  ngOnInit(): void {
    this.charger();
  }

  protected charger(): void {
    this.chargement.set(true);
    this.service
      .listerVentes({
        statut: this.statut(),
        date_debut: this.dateDebut(),
        date_fin: this.dateFin(),
        page: this.page(),
      })
      .subscribe({
        next: (reponse) => {
          this.ventes.set(reponse.results);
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

  protected filtrerDateDebut(event: Event): void {
    this.dateDebut.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.charger();
  }

  protected filtrerDateFin(event: Event): void {
    this.dateFin.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.charger();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.charger();
  }

  protected async annuler(vente: Vente): Promise<void> {
    const confirme = await this.confirm.confirmer(
      vente.statut === 'VALIDEE'
        ? `Annuler la vente #${vente.id} ? Le stock sera restauré.`
        : `Annuler le ticket #${vente.id} ?`,
      'Annulation de vente',
      'Annuler la vente',
    );
    if (!confirme) {
      return;
    }
    this.service.annulerVente(vente.id).subscribe({
      next: () => {
        this.notification.succes('Vente annulée.');
        this.charger();
      },
    });
  }
}
