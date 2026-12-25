import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export type Filtres = Record<string, string | number | boolean | null | undefined>;

/**
 * Point d'entrée unique vers l'API REST Django.
 * Les services métier s'appuient sur ce service.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  get<T>(endpoint: string, filtres?: Filtres): Observable<T> {
    return this.http.get<T>(this.url(endpoint), { params: this.params(filtres) });
  }

  post<T>(endpoint: string, body: unknown): Observable<T> {
    return this.http.post<T>(this.url(endpoint), body);
  }

  put<T>(endpoint: string, body: unknown): Observable<T> {
    return this.http.put<T>(this.url(endpoint), body);
  }

  patch<T>(endpoint: string, body: unknown): Observable<T> {
    return this.http.patch<T>(this.url(endpoint), body);
  }

  delete<T = void>(endpoint: string): Observable<T> {
    return this.http.delete<T>(this.url(endpoint));
  }

  private params(filtres?: Filtres): HttpParams {
    let params = new HttpParams();
    if (!filtres) {
      return params;
    }
    for (const [cle, valeur] of Object.entries(filtres)) {
      if (valeur !== null && valeur !== undefined && valeur !== '') {
        params = params.set(cle, String(valeur));
      }
    }
    return params;
  }

  private url(endpoint: string): string {
    return `${this.baseUrl}/${endpoint.replace(/^\/+/, '')}`;
  }
}
