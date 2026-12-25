import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  DashboardAdmin,
  DashboardVendeur,
  Montant,
} from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { DateFrPipe } from '../../shared/pipes/date-fr.pipe';
import { FcPipe } from '../../shared/pipes/fc.pipe';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, FcPipe, DateFrPipe],
  template: `
    @if (chargement()) {
      <div class="loading">Chargement du tableau de bord…</div>
    } @else if (estAdmin()) {
      @if (adminData(); as d) {
        <div class="page-header">
          <div>
            <h1>Tableau de bord</h1>
            <p>Vue d'ensemble de la boutique</p>
          </div>
          <a routerLink="/ventes" class="btn btn-primary">+ Nouvelle vente</a>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <span class="stat-label">Produits</span>
            <strong>{{ d.produits }}</strong>
            <small>articles au catalogue</small>
          </div>
          <div class="stat-card">
            <span class="stat-label">Catégories</span>
            <strong>{{ d.categories }}</strong>
            <small>familles de produits</small>
          </div>
          <div class="stat-card">
            <span class="stat-label">Fournisseurs</span>
            <strong>{{ d.fournisseurs }}</strong>
            <small>partenaires enregistrés</small>
          </div>
          <div class="stat-card">
            <span class="stat-label">Utilisateurs actifs</span>
            <strong>{{ d.utilisateurs_actifs }}</strong>
            <small>comptes opérationnels</small>
          </div>
          <div class="stat-card accent">
            <span class="stat-label">Ventes du jour</span>
            <strong>{{ d.ventes_jour }}</strong>
            <small>tickets validés</small>
          </div>
          <div class="stat-card accent">
            <span class="stat-label">Chiffre d'affaires du jour</span>
            <strong>{{ d.ca_jour | fc }}</strong>
            <small>encaissements validés</small>
          </div>
          <div class="stat-card">
            <span class="stat-label">Valeur du stock</span>
            <strong>{{ d.valeur_stock | fc }}</strong>
            <small>prix × quantités</small>
          </div>
          <div class="stat-card danger">
            <span class="stat-label">Produits en alerte</span>
            <strong>{{ d.produits_alerte }}</strong>
            <small>seuil atteint ou rupture</small>
          </div>
        </div>

        <div class="grid-2">
          <section class="card">
            <div class="card-header">
              <h2>Ventes des 7 derniers jours</h2>
            </div>
            <div class="chart">
              @for (jour of d.ventes_par_jour; track jour.date) {
                <div class="chart-col">
                  <div class="chart-bar" [style.height.%]="hauteur(jour.montant)"></div>
                  <span>{{ jour.date | dateFr: false }}</span>
                  <small>{{ jour.nombre }} vente(s)</small>
                </div>
              }
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <h2>Produits les plus vendus</h2>
            </div>
            @for (produit of d.top_produits; track produit.produit_id) {
              <div class="rank-row">
                <span>{{ produit.nom }}</span>
                <strong>{{ produit.quantite }} vendus</strong>
              </div>
            } @empty {
              <p class="muted">Aucune vente enregistrée pour le moment.</p>
            }
          </section>
        </div>

        <div class="grid-2">
          <section class="card">
            <div class="card-header">
              <h2>Dernières ventes</h2>
              <a routerLink="/ventes/liste" class="lien">Tout voir</a>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>N°</th>
                    <th>Date</th>
                    <th>Vendeur</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  @for (vente of d.dernieres_ventes; track vente.id) {
                    <tr>
                      <td>#{{ vente.id }}</td>
                      <td>{{ vente.date_vente | dateFr }}</td>
                      <td>{{ vente.vendeur }}</td>
                      <td>{{ vente.total | fc }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="muted">Aucune vente.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <h2>Derniers mouvements de stock</h2>
              <a routerLink="/stock" class="lien">Tout voir</a>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th>Type</th>
                    <th>Qté</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  @for (mouvement of d.derniers_mouvements; track mouvement.id) {
                    <tr>
                      <td>{{ mouvement.produit }}</td>
                      <td>{{ mouvement.type_mouvement }}</td>
                      <td>{{ mouvement.quantite }}</td>
                      <td>{{ mouvement.date | dateFr }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="muted">Aucun mouvement.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section class="card assistant-cta">
          <div>
            <h2>🤖 Assistant IA Gemini</h2>
            <p class="muted">
              Posez une question sur le stock, les ruptures, les seuils ou les
              ventes.
            </p>
          </div>
          <a routerLink="/assistant" class="btn btn-primary">Ouvrir l'assistant</a>
        </section>
      }
    } @else {
      @if (vendeurData(); as d) {
        <div class="page-header">
          <div>
            <h1>Mon tableau de bord</h1>
            <p>Votre activité du jour</p>
          </div>
          <a routerLink="/ventes" class="btn btn-primary">Lancer une vente</a>
        </div>

        <div class="stats-grid">
          <div class="stat-card accent">
            <span class="stat-label">Mes ventes du jour</span>
            <strong>{{ d.ventes_jour }}</strong>
            <small>tickets validés</small>
          </div>
          <div class="stat-card accent">
            <span class="stat-label">Mon chiffre d'affaires</span>
            <strong>{{ d.ca_jour | fc }}</strong>
            <small>aujourd'hui</small>
          </div>
          <div class="stat-card" [class.danger]="!d.caisse">
            <span class="stat-label">Ma caisse</span>
            <strong>{{ d.caisse ? 'Ouverte' : 'Fermée' }}</strong>
            <small>
              @if (d.caisse) {
                depuis {{ d.caisse.date_ouverture | dateFr }}
              } @else {
                ouvrez une caisse pour vendre
              }
            </small>
          </div>
        </div>

        <div class="grid-2">
          <section class="card">
            <div class="card-header">
              <h2>Ma caisse</h2>
              <a routerLink="/caisse" class="lien">Gérer</a>
            </div>
            @if (d.caisse; as caisse) {
              <div class="detail-list">
                <div><span>Ouverte le</span><strong>{{ caisse.date_ouverture | dateFr }}</strong></div>
                <div><span>Montant initial</span><strong>{{ caisse.montant_initial | fc }}</strong></div>
                <div><span>Montant théorique</span><strong>{{ caisse.montant_theorique | fc }}</strong></div>
              </div>
            } @else {
              <p class="muted">
                Aucune session ouverte. Rendez-vous dans « Caisse » pour
                commencer.
              </p>
            }
          </section>

          <section class="card">
            <div class="card-header">
              <h2>Mes dernières ventes</h2>
              <a routerLink="/ventes/liste" class="lien">Tout voir</a>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>N°</th>
                    <th>Date</th>
                    <th>Total</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  @for (vente of d.dernieres_ventes; track vente.id) {
                    <tr>
                      <td>#{{ vente.id }}</td>
                      <td>{{ vente.date_vente | dateFr }}</td>
                      <td>{{ vente.total | fc }}</td>
                      <td><span class="badge">{{ vente.statut_libelle }}</span></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="muted">Aucune vente.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section class="card assistant-cta">
          <div>
            <h2>🤖 Assistant IA Gemini</h2>
            <p class="muted">
              Besoin d'un conseil sur vos stocks ou vos ventes ? Interrogez
              l'assistant.
            </p>
          </div>
          <a routerLink="/assistant" class="btn btn-primary">Ouvrir l'assistant</a>
        </section>
      }
    }
  `,
})
export class Dashboard implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);

  protected readonly estAdmin = this.auth.estAdmin;
  protected readonly chargement = signal(true);
  protected readonly adminData = signal<DashboardAdmin | null>(null);
  protected readonly vendeurData = signal<DashboardVendeur | null>(null);

  protected readonly maxVentes = computed(() =>
    Math.max(
      1,
      ...(this.adminData()?.ventes_par_jour.map((jour) => Number(jour.montant)) ??
        [1]),
    ),
  );

  ngOnInit(): void {
    if (this.estAdmin()) {
      this.dashboardService.admin().subscribe({
        next: (data) => {
          this.adminData.set(data);
          this.chargement.set(false);
        },
        error: () => this.chargement.set(false),
      });
    } else {
      this.dashboardService.vendeur().subscribe({
        next: (data) => {
          this.vendeurData.set(data);
          this.chargement.set(false);
        },
        error: () => this.chargement.set(false),
      });
    }
  }

  protected hauteur(montant: Montant): number {
    return Math.max(4, (Number(montant) / this.maxVentes()) * 100);
  }
}
