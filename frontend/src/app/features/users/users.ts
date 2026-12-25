import { Component, OnInit, inject, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { Role, Utilisateur } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { NotificationService } from '../../core/services/notification.service';
import { UtilisateurService } from '../../core/services/utilisateur.service';
import { ModalComponent } from '../../shared/components/modal';
import { PaginationComponent } from '../../shared/components/pagination';

@Component({
  selector: 'app-users',
  imports: [ReactiveFormsModule, ModalComponent, PaginationComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Utilisateurs</h1>
        <p>Comptes administrateurs et vendeurs de la boutique.</p>
      </div>
      <button type="button" class="btn btn-primary" (click)="ouvrirCreation()">
        + Nouvel utilisateur
      </button>
    </div>

    <section class="card">
      <div class="toolbar">
        <input
          type="search"
          placeholder="Rechercher un utilisateur…"
          (input)="rechercher($event)"
        />
        <select (change)="filtrerRole($event)">
          <option value="">Tous les rôles</option>
          <option value="ADMINISTRATEUR">Administrateur</option>
          <option value="VENDEUR">Vendeur</option>
        </select>
      </div>

      @if (chargement()) {
        <div class="loading">Chargement…</div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Utilisateur</th>
                <th>Nom complet</th>
                <th>Email</th>
                <th>Rôle</th>
                <th>Statut</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (utilisateur of utilisateurs(); track utilisateur.id) {
                <tr>
                  <td>{{ utilisateur.username }}</td>
                  <td>{{ utilisateur.nom_complet }}</td>
                  <td>{{ utilisateur.email || '—' }}</td>
                  <td>
                    <span class="badge" [class.badge-admin]="utilisateur.role === 'ADMINISTRATEUR'">
                      {{ utilisateur.role === 'ADMINISTRATEUR' ? 'Administrateur' : 'Vendeur' }}
                    </span>
                  </td>
                  <td>
                    <span class="badge" [class.badge-succes]="utilisateur.is_active" [class.badge-erreur]="!utilisateur.is_active">
                      {{ utilisateur.is_active ? 'Actif' : 'Désactivé' }}
                    </span>
                  </td>
                  <td class="actions">
                    <button type="button" class="btn btn-secondary btn-sm" (click)="ouvrirEdition(utilisateur)">
                      Modifier
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm"
                      [class.btn-danger]="utilisateur.is_active"
                      [class.btn-primary]="!utilisateur.is_active"
                      [disabled]="utilisateur.id === monId()"
                      (click)="basculerStatut(utilisateur)"
                    >
                      {{ utilisateur.is_active ? 'Désactiver' : 'Activer' }}
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="muted">Aucun utilisateur trouvé.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination [count]="count()" [page]="page()" (changer)="changerPage($event)" />
      }
    </section>

    <app-modal
      [titre]="enEdition() ? 'Modifier le compte' : 'Nouvel utilisateur'"
      [ouvert]="modalOuvert()"
      (fermer)="modalOuvert.set(false)"
    >
      <form [formGroup]="form" (ngSubmit)="enregistrer()">
        <div class="form-grid">
          <div class="field">
            <label for="username">Nom d'utilisateur *</label>
            <input id="username" type="text" formControlName="username" />
            @if (form.controls.username.touched && form.controls.username.invalid) {
              <small class="champ-erreur">Le nom d'utilisateur est obligatoire.</small>
            }
          </div>
          <div class="field">
            <label for="role">Rôle *</label>
            <select id="role" formControlName="role">
              <option value="VENDEUR">Vendeur</option>
              <option value="ADMINISTRATEUR">Administrateur</option>
            </select>
          </div>
          <div class="field">
            <label for="first_name">Prénom</label>
            <input id="first_name" type="text" formControlName="first_name" />
          </div>
          <div class="field">
            <label for="last_name">Nom</label>
            <input id="last_name" type="text" formControlName="last_name" />
          </div>
          <div class="field span-2">
            <label for="email">Email</label>
            <input id="email" type="email" formControlName="email" />
          </div>
          <div class="field span-2">
            <label for="password">
              Mot de passe {{ enEdition() ? '(laisser vide pour ne pas changer)' : '*' }}
            </label>
            <input id="password" type="password" formControlName="password" autocomplete="new-password" />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <small class="champ-erreur">6 caractères minimum.</small>
            }
          </div>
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
export class Users implements OnInit {
  private readonly service = inject(UtilisateurService);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmService);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly utilisateurs = signal<Utilisateur[]>([]);
  protected readonly count = signal(0);
  protected readonly page = signal(1);
  protected readonly recherche = signal('');
  protected readonly role = signal('');
  protected readonly chargement = signal(false);
  protected readonly modalOuvert = signal(false);
  protected readonly enEdition = signal<Utilisateur | null>(null);
  protected readonly monId = signal(this.auth.utilisateur()?.id ?? 0);

  protected readonly form = this.fb.group({
    username: ['', Validators.required],
    first_name: [''],
    last_name: [''],
    email: [''],
    role: ['VENDEUR' as Role, Validators.required],
    password: [''],
  });

  ngOnInit(): void {
    this.charger();
  }

  protected charger(): void {
    this.chargement.set(true);
    this.service
      .lister({
        search: this.recherche(),
        role: this.role(),
        page: this.page(),
      })
      .subscribe({
        next: (reponse) => {
          this.utilisateurs.set(reponse.results);
          this.count.set(reponse.count);
          this.chargement.set(false);
        },
        error: () => this.chargement.set(false),
      });
  }

  protected rechercher(event: Event): void {
    this.recherche.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.charger();
  }

  protected filtrerRole(event: Event): void {
    this.role.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.charger();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.charger();
  }

  protected ouvrirCreation(): void {
    this.enEdition.set(null);
    this.form.reset({
      username: '',
      first_name: '',
      last_name: '',
      email: '',
      role: 'VENDEUR',
      password: '',
    });
    this.modalOuvert.set(true);
  }

  protected ouvrirEdition(utilisateur: Utilisateur): void {
    this.enEdition.set(utilisateur);
    this.form.setValue({
      username: utilisateur.username,
      first_name: utilisateur.first_name,
      last_name: utilisateur.last_name,
      email: utilisateur.email,
      role: utilisateur.role,
      password: '',
    });
    this.modalOuvert.set(true);
  }

  protected enregistrer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const utilisateur = this.enEdition();
    const valeurs: Record<string, string> = { ...this.form.getRawValue() };
    if (!valeurs['password']) {
      delete valeurs['password'];
    }

    const operation = utilisateur
      ? this.service.modifier(utilisateur.id, valeurs)
      : this.service.creer(valeurs);

    operation.subscribe({
      next: () => {
        this.notification.succes('Utilisateur enregistré.');
        this.modalOuvert.set(false);
        this.charger();
      },
    });
  }

  protected async basculerStatut(utilisateur: Utilisateur): Promise<void> {
    const action = utilisateur.is_active ? 'désactiver' : 'activer';
    const confirme = await this.confirm.confirmer(
      `Voulez-vous ${action} le compte de « ${utilisateur.username} » ?`,
      'Statut du compte',
      utilisateur.is_active ? 'Désactiver' : 'Activer',
    );
    if (!confirme) {
      return;
    }
    const operation = utilisateur.is_active
      ? this.service.desactiver(utilisateur.id)
      : this.service.activer(utilisateur.id);
    operation.subscribe({
      next: () => {
        this.notification.succes('Statut du compte mis à jour.');
        this.charger();
      },
    });
  }
}
