import { Component, OnInit, inject, signal } from '@angular/core';

import { Alerte } from '../../core/models/models';
import { AlerteService } from '../../core/services/alerte.service';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { NotificationService } from '../../core/services/notification.service';
import { PaginationComponent } from '../../shared/components/pagination';
import { DateFrPipe } from '../../shared/pipes/date-fr.pipe';

@Component({
  selector: 'app-alerts',
  imports: [PaginationComponent, DateFrPipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Alertes</h1>
        <p>Surveillance des stocks faibles et des ruptures.</p>
      </div>
      @if (auth.estAdmin()) {
        <button type="button" class="btn btn-primary" (click)="generer()">
          Analyser les stocks
        </button>
      }
    </div>

    <section class="card">
      <div class="toolbar">
        <select (change)="filtrerStatut($event)">
          <option value="false">Non résolues</option>
          <option value="true">Résolues</option>
          <option value="">Toutes</option>
        </select>
        <select (change)="filtrerType($event)">
          <option value="">Tous les types</option>
          <option value="STOCK_FAIBLE">Stock faible</option>
          <option value="RUPTURE_STOCK">Rupture de stock</option>
          <option value="AUTRE">Autre</option>
        </select>
        <select (change)="filtrerNiveau($event)">
          <option value="">Tous les niveaux</option>
          <option value="INFO">Information</option>
          <option value="AVERTISSEMENT">Avertissement</option>
          <option value="CRITIQUE">Critique</option>
        </select>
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
                <th>Niveau</th>
                <th>Message</th>
                <th>Statut</th>
                @if (auth.estAdmin()) {
                  <th class="actions-col">Actions</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (alerte of alertes(); track alerte.id) {
                <tr>
                  <td>{{ alerte.created_at | dateFr }}</td>
                  <td>{{ alerte.produit_nom }}</td>
                  <td>{{ alerte.type_alerte_libelle }}</td>
                  <td>
                    <span
                      class="badge"
                      [class.badge-erreur]="alerte.niveau === 'CRITIQUE'"
                      [class.badge-alerte]="alerte.niveau === 'AVERTISSEMENT'"
                      [class.badge-info]="alerte.niveau === 'INFO'"
                    >
                      {{ alerte.niveau_libelle }}
                    </span>
                  </td>
                  <td>{{ alerte.message }}</td>
                  <td>
                    <span class="badge" [class.badge-succes]="alerte.resolue">
                      {{ alerte.resolue ? 'Résolue' : 'Active' }}
                    </span>
                  </td>
                  @if (auth.estAdmin()) {
                    <td class="actions">
                      @if (!alerte.resolue) {
                        <button type="button" class="btn btn-secondary btn-sm" (click)="resoudre(alerte)">
                          Résoudre
                        </button>
                      }
                    </td>
                  }
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="auth.estAdmin() ? 7 : 6" class="muted">
                    Aucune alerte.
                  </td>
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
export class Alerts implements OnInit {
  private readonly service = inject(AlerteService);
  private readonly confirm = inject(ConfirmService);
  private readonly notification = inject(NotificationService);
  protected readonly auth = inject(AuthService);

  protected readonly alertes = signal<Alerte[]>([]);
  protected readonly count = signal(0);
  protected readonly page = signal(1);
  protected readonly chargement = signal(false);
  private readonly statut = signal('false');
  private readonly type = signal('');
  private readonly niveau = signal('');

  ngOnInit(): void {
    this.charger();
  }

  protected charger(): void {
    this.chargement.set(true);
    this.service
      .listerAlertes({
        resolue: this.statut(),
        type_alerte: this.type(),
        niveau: this.niveau(),
        page: this.page(),
      })
      .subscribe({
        next: (reponse) => {
          this.alertes.set(reponse.results);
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

  protected filtrerType(event: Event): void {
    this.type.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.charger();
  }

  protected filtrerNiveau(event: Event): void {
    this.niveau.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.charger();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.charger();
  }

  protected generer(): void {
    this.service.generer().subscribe({
      next: (reponse) => {
        this.notification.succes(reponse.detail);
        this.charger();
      },
    });
  }

  protected async resoudre(alerte: Alerte): Promise<void> {
    const confirme = await this.confirm.confirmer(
      `Marquer l'alerte « ${alerte.produit_nom} » comme résolue ?`,
      'Résolution d\'alerte',
      'Résoudre',
    );
    if (!confirme) {
      return;
    }
    this.service.resoudre(alerte.id).subscribe({
      next: () => {
        this.notification.succes('Alerte résolue.');
        this.charger();
      },
    });
  }
}
