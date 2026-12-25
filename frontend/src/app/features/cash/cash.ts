import { Component, OnInit, inject, signal } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { Paiement, SessionCaisse } from '../../core/models/models';
import { ConfirmService } from '../../core/services/confirm.service';
import { NotificationService } from '../../core/services/notification.service';
import { VenteService } from '../../core/services/vente.service';
import { PaginationComponent } from '../../shared/components/pagination';
import { DateFrPipe } from '../../shared/pipes/date-fr.pipe';
import { FcPipe } from '../../shared/pipes/fc.pipe';

@Component({
  selector: 'app-cash',
  imports: [ReactiveFormsModule, PaginationComponent, DateFrPipe, FcPipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Caisse</h1>
        <p>Ouverture, clôture et suivi des encaissements.</p>
      </div>
    </div>

    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <h2>Ma caisse actuelle</h2>
          @if (caisse(); as session) {
            <span class="badge badge-succes">{{ session.statut_libelle }}</span>
          } @else {
            <span class="badge badge-erreur">Fermée</span>
          }
        </div>

        @if (caisse(); as session) {
          <div class="detail-list">
            <div><span>Ouverte le</span><strong>{{ session.date_ouverture | dateFr }}</strong></div>
            <div><span>Montant initial</span><strong>{{ session.montant_initial | fc }}</strong></div>
            <div><span>Ventes validées</span><strong>{{ session.nb_ventes }}</strong></div>
            <div><span>Montant théorique</span><strong>{{ session.montant_theorique | fc }}</strong></div>
          </div>
        } @else {
          <p class="muted">
            Aucune session ouverte. Renseignez un fond de caisse pour commencer.
          </p>
          <form [formGroup]="formOuverture" (ngSubmit)="ouvrir()">
            <div class="field">
              <label for="montant_initial">Montant initial (FC) *</label>
              <input
                id="montant_initial"
                type="number"
                min="0"
                step="0.01"
                formControlName="montant_initial"
              />
            </div>
            <button type="submit" class="btn btn-primary">Ouvrir la caisse</button>
          </form>
        }
      </section>

      @if (caisse(); as session) {
        <section class="card">
          <div class="card-header">
            <h2>Clôturer la caisse</h2>
          </div>
          <p class="muted">
            Comptez l'argent réellement présent en caisse. L'écart sera calculé
            par rapport au montant théorique.
          </p>
          <form [formGroup]="formCloture" (ngSubmit)="cloturer(session)">
            <div class="field">
              <label for="montant_final">Montant final compté (FC) *</label>
              <input
                id="montant_final"
                type="number"
                min="0"
                step="0.01"
                formControlName="montant_final"
              />
            </div>
            <div class="recap-total">
              <span>Écart estimé</span>
              <strong [class.valeur-negative]="ecart() < 0" [class.valeur-positive]="ecart() > 0">
                {{ ecart() | fc }}
              </strong>
            </div>
            <button type="submit" class="btn btn-danger">Clôturer la caisse</button>
          </form>
        </section>
      }
    </div>

    <section class="card">
      <div class="card-header">
        <h2>Historique des caisses</h2>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>N°</th>
              <th>Vendeur</th>
              <th>Ouverture</th>
              <th>Clôture</th>
              <th>Initial</th>
              <th>Théorique</th>
              <th>Final</th>
              <th>Écart</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            @for (session of caisses(); track session.id) {
              <tr>
                <td>#{{ session.id }}</td>
                <td>{{ session.vendeur_nom }}</td>
                <td>{{ session.date_ouverture | dateFr }}</td>
                <td>{{ session.date_cloture | dateFr }}</td>
                <td>{{ session.montant_initial | fc }}</td>
                <td>{{ session.montant_theorique | fc }}</td>
                <td>{{ session.montant_final !== null ? (session.montant_final | fc) : '—' }}</td>
                <td
                  [class.valeur-negative]="Number(session.ecart) < 0"
                  [class.valeur-positive]="Number(session.ecart) > 0"
                >
                  {{ session.ecart !== null ? (session.ecart | fc) : '—' }}
                </td>
                <td>
                  <span class="badge" [class.badge-succes]="session.statut === 'OUVERTE'">
                    {{ session.statut_libelle }}
                  </span>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="9" class="muted">Aucune session de caisse.</td></tr>
            }
          </tbody>
        </table>
      </div>
      <app-pagination [count]="countCaisses()" [page]="page()" (changer)="changerPage($event)" />
    </section>

    <section class="card">
      <div class="card-header">
        <h2>Derniers paiements</h2>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Vente</th>
              <th>Date</th>
              <th>Vendeur</th>
              <th>Mode</th>
              <th>Montant</th>
            </tr>
          </thead>
          <tbody>
            @for (paiement of paiements(); track paiement.id) {
              <tr>
                <td>#{{ paiement.vente }}</td>
                <td>{{ paiement.date_paiement | dateFr }}</td>
                <td>{{ paiement.vendeur_nom }}</td>
                <td>{{ paiement.mode_paiement_libelle }}</td>
                <td>{{ paiement.montant | fc }}</td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted">Aucun paiement.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class Cash implements OnInit {
  private readonly ventes = inject(VenteService);
  private readonly confirm = inject(ConfirmService);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  protected readonly caisse = signal<SessionCaisse | null>(null);
  protected readonly caisses = signal<SessionCaisse[]>([]);
  protected readonly paiements = signal<Paiement[]>([]);
  protected readonly countCaisses = signal(0);
  protected readonly page = signal(1);
  protected readonly Number = Number;

  protected readonly formOuverture = this.fb.group({
    montant_initial: [0, [Validators.required, Validators.min(0)]],
  });
  protected readonly formCloture = this.fb.group({
    montant_final: [0, [Validators.required, Validators.min(0)]],
  });

  protected ecart(): number {
    const session = this.caisse();
    if (!session) {
      return 0;
    }
    const final = Number(this.formCloture.controls.montant_final.value ?? 0);
    return final - Number(session.montant_theorique);
  }

  ngOnInit(): void {
    this.chargerCaisse();
    this.chargerHistorique();
    this.chargerPaiements();
  }

  private chargerCaisse(): void {
    this.ventes.caisseCourante().subscribe({
      next: (session) => {
        this.caisse.set(session);
        if (session) {
          this.formCloture.reset({
            montant_final: Number(session.montant_theorique),
          });
        }
      },
    });
  }

  private chargerHistorique(): void {
    this.ventes.listerCaisses({ page: this.page() }).subscribe({
      next: (reponse) => {
        this.caisses.set(reponse.results);
        this.countCaisses.set(reponse.count);
      },
    });
  }

  private chargerPaiements(): void {
    this.ventes.listerPaiements({ page_size: 10 }).subscribe({
      next: (reponse) => this.paiements.set(reponse.results),
    });
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.chargerHistorique();
  }

  protected ouvrir(): void {
    if (this.formOuverture.invalid) {
      this.formOuverture.markAllAsTouched();
      return;
    }
    const montant = Number(this.formOuverture.controls.montant_initial.value ?? 0);
    this.ventes.ouvrirCaisse(montant).subscribe({
      next: () => {
        this.notification.succes('Caisse ouverte.');
        this.formOuverture.reset({ montant_initial: 0 });
        this.chargerCaisse();
        this.chargerHistorique();
      },
    });
  }

  protected async cloturer(session: SessionCaisse): Promise<void> {
    if (this.formCloture.invalid) {
      this.formCloture.markAllAsTouched();
      return;
    }
    const confirme = await this.confirm.confirmer(
      `Clôturer la caisse #${session.id} avec un écart de ${this.ecart()} FC ?`,
      'Clôture de caisse',
      'Clôturer',
    );
    if (!confirme) {
      return;
    }
    const montant = Number(this.formCloture.controls.montant_final.value ?? 0);
    this.ventes.cloturerCaisse(session.id, montant).subscribe({
      next: () => {
        this.notification.succes('Caisse clôturée.');
        this.caisse.set(null);
        this.chargerHistorique();
      },
    });
  }
}
