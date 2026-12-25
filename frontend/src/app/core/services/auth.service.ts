import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { TOKEN_KEY, USER_KEY } from '../constants';
import { LoginResponse, Utilisateur } from '../models/models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiUrl}/accounts`;

  private readonly _utilisateur = signal<Utilisateur | null>(this.lireUtilisateur());
  readonly utilisateur = this._utilisateur.asReadonly();
  readonly estAdmin = computed(
    () => this._utilisateur()?.role === 'ADMINISTRATEUR',
  );
  readonly estConnecte = computed(() => !!this.token);

  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/login/`, { username, password })
      .pipe(
        tap((response) => {
          localStorage.setItem(TOKEN_KEY, response.token);
          localStorage.setItem(USER_KEY, JSON.stringify(response.utilisateur));
          this._utilisateur.set(response.utilisateur);
        }),
      );
  }

  logout(): void {
    this.http.post(`${this.baseUrl}/logout/`, {}).subscribe({
      next: () => this.clearSession(),
      error: () => this.clearSession(),
    });
  }

  clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._utilisateur.set(null);
    void this.router.navigate(['/login']);
  }

  private lireUtilisateur(): Utilisateur | null {
    const brut = localStorage.getItem(USER_KEY);
    if (!brut) {
      return null;
    }
    try {
      return JSON.parse(brut) as Utilisateur;
    } catch {
      localStorage.removeItem(USER_KEY);
      return null;
    }
  }
}
