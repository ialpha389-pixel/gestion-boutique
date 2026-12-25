import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';

import { extraireMessageErreur } from '../../core/error.utils';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  template: `
    <div class="login-page">
      <section class="login-brand">
        <span class="brand-logo grand">GB</span>
        <h1>GestionBoutique</h1>
        <p>
          Gérez vos produits, votre stock, vos ventes et votre caisse depuis
          une seule application.
        </p>
        <ul>
          <li>📦 Catalogue et stock en temps réel</li>
          <li>🧾 Ventes et reçus imprimables</li>
          <li>💰 Caisse et suivi des paiements</li>
          <li>🤖 Assistant IA Gemini</li>
        </ul>
      </section>

      <section class="login-form-panel">
        <div class="login-card">
          <h2>Connexion</h2>
          <p class="muted">Accédez à votre espace de gestion.</p>

          <form [formGroup]="form" (ngSubmit)="soumettre()">
            <div class="field">
              <label for="username">Nom d'utilisateur</label>
              <input
                id="username"
                type="text"
                formControlName="username"
                autocomplete="username"
                placeholder="admin"
              />
              @if (form.controls.username.touched && form.controls.username.invalid) {
                <small class="champ-erreur">Le nom d'utilisateur est obligatoire.</small>
              }
            </div>

            <div class="field">
              <label for="password">Mot de passe</label>
              <input
                id="password"
                type="password"
                formControlName="password"
                autocomplete="current-password"
                placeholder="••••••••"
              />
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <small class="champ-erreur">Le mot de passe est obligatoire.</small>
              }
            </div>

            @if (erreur()) {
              <div class="form-error">{{ erreur() }}</div>
            }

            <button type="submit" class="btn btn-primary btn-block" [disabled]="chargement()">
              {{ chargement() ? 'Connexion…' : 'Se connecter' }}
            </button>
          </form>
        </div>
      </section>
    </div>
  `,
})
export class Login {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly chargement = signal(false);
  protected readonly erreur = signal<string | null>(null);
  protected readonly form = this.fb.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  protected soumettre(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.chargement()) {
      return;
    }
    const { username, password } = this.form.getRawValue();
    this.chargement.set(true);
    this.erreur.set(null);

    this.auth.login(username, password).subscribe({
      next: () => {
        this.chargement.set(false);
        void this.router.navigate(['/dashboard']);
      },
      error: (erreur: HttpErrorResponse) => {
        this.chargement.set(false);
        this.erreur.set(extraireMessageErreur(erreur));
      },
    });
  }
}
