import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../core/services/auth.service';

interface LienMenu {
  label: string;
  route: string;
  icone: string;
  adminSeulement?: boolean;
}

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="app-shell">
      <aside class="sidebar" [class.sidebar-ouverte]="menuOuvert()">
        <div class="brand">
          <span class="brand-logo">GB</span>
          <div>
            <strong>GestionBoutique</strong>
            <small>Gestion de boutique</small>
          </div>
        </div>

        <nav class="menu">
          @for (lien of liensVisibles(); track lien.route) {
            <a
              [routerLink]="lien.route"
              routerLinkActive="actif"
              [routerLinkActiveOptions]="{ exact: lien.route === '/dashboard' }"
              (click)="fermerMenu()"
            >
              <span class="menu-icone">{{ lien.icone }}</span>
              {{ lien.label }}
            </a>
          }
        </nav>

        <div class="sidebar-footer">
          <span class="avatar">{{ initiale() }}</span>
          <div>
            <strong>{{ auth.utilisateur()?.nom_complet || auth.utilisateur()?.username }}</strong>
            <small>{{ auth.estAdmin() ? 'Administrateur' : 'Vendeur' }}</small>
          </div>
        </div>
      </aside>

      @if (menuOuvert()) {
        <div class="sidebar-overlay" (click)="fermerMenu()"></div>
      }

      <div class="main">
        <header class="topbar">
          <button
            type="button"
            class="icon-btn burger"
            (click)="menuOuvert.set(!menuOuvert())"
            aria-label="Menu"
          >
            ☰
          </button>
          <div class="topbar-titre">
            Bonjour, {{ auth.utilisateur()?.nom_complet || auth.utilisateur()?.username }}
          </div>
          <div class="topbar-actions">
            <span class="badge" [class.badge-admin]="auth.estAdmin()">
              {{ auth.estAdmin() ? 'Administrateur' : 'Vendeur' }}
            </span>
            <button type="button" class="btn btn-secondary btn-sm" (click)="deconnexion()">
              Déconnexion
            </button>
          </div>
        </header>

        <main class="content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class MainLayout {
  protected readonly auth = inject(AuthService);
  protected readonly menuOuvert = signal(false);

  private readonly liens: LienMenu[] = [
    { label: 'Tableau de bord', route: '/dashboard', icone: '📊' },
    { label: 'Nouvelle vente', route: '/ventes', icone: '🛒' },
    { label: 'Ventes', route: '/ventes/liste', icone: '🧾' },
    { label: 'Caisse', route: '/caisse', icone: '💰' },
    { label: 'Produits', route: '/produits', icone: '📦', adminSeulement: true },
    { label: 'Catégories', route: '/categories', icone: '🗂️', adminSeulement: true },
    { label: 'Fournisseurs', route: '/fournisseurs', icone: '🚚', adminSeulement: true },
    { label: 'Stock', route: '/stock', icone: '📥', adminSeulement: true },
    { label: 'Inventaires', route: '/inventaires', icone: '🧮', adminSeulement: true },
    { label: 'Alertes', route: '/alertes', icone: '🔔' },
    { label: 'Réassort', route: '/reassort', icone: '📝' },
    { label: 'Assistant IA', route: '/assistant', icone: '🤖' },
    {
      label: 'Utilisateurs',
      route: '/utilisateurs',
      icone: '👥',
      adminSeulement: true,
    },
  ];

  protected liensVisibles(): LienMenu[] {
    return this.liens.filter(
      (lien) => !lien.adminSeulement || this.auth.estAdmin(),
    );
  }

  protected initiale(): string {
    const utilisateur = this.auth.utilisateur();
    const source = utilisateur?.nom_complet || utilisateur?.username || '?';
    return source.charAt(0).toUpperCase();
  }

  protected fermerMenu(): void {
    this.menuOuvert.set(false);
  }

  protected deconnexion(): void {
    this.auth.logout();
  }
}
