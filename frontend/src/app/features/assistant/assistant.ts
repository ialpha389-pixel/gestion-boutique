import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';

import { extraireMessageErreur } from '../../core/error.utils';
import { AlerteService } from '../../core/services/alerte.service';

interface Message {
  role: 'user' | 'assistant';
  texte: string;
}

@Component({
  selector: 'app-assistant',
  template: `
    <div class="page-header">
      <div>
        <h1>Assistant IA</h1>
        <p>Posez vos questions sur le stock, les ventes et le réassort.</p>
      </div>
      <span class="badge badge-admin">Propulsé par Gemini</span>
    </div>

    <div class="assistant-layout">
      <section class="card chat">
        <div class="chat-messages">
          @for (message of messages(); track $index) {
            <div class="chat-message" [class.user]="message.role === 'user'">
              <div class="chat-bulle">{{ message.texte }}</div>
            </div>
          }
          @if (chargement()) {
            <div class="chat-message">
              <div class="chat-bulle muted">L'assistant réfléchit…</div>
            </div>
          }
        </div>
        <div class="chat-input">
          <input
            #question
            type="text"
            placeholder="Ex. : quels produits dois-je réapprovisionner ?"
            (keydown.enter)="envoyerDepuisChamp(question)"
          />
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="chargement()"
            (click)="envoyerDepuisChamp(question)"
          >
            Envoyer
          </button>
        </div>
      </section>

      <aside class="card">
        <div class="card-header">
          <h2>Suggestions</h2>
        </div>
        <div class="suggestions">
          @for (suggestion of suggestions; track suggestion) {
            <button
              type="button"
              class="btn btn-secondary btn-block"
              (click)="envoyer(suggestion)"
            >
              {{ suggestion }}
            </button>
          }
        </div>
        <p class="muted">
          L'assistant consulte les données de la boutique mais ne peut jamais
          modifier le stock, valider une vente ou supprimer des données.
        </p>
      </aside>
    </div>
  `,
})
export class Assistant {
  private readonly service = inject(AlerteService);

  protected readonly messages = signal<Message[]>([
    {
      role: 'assistant',
      texte:
        "Bonjour ! Je suis votre assistant de gestion. Je peux analyser le stock, les ruptures, les seuils d'alerte et les tendances de vente. Que souhaitez-vous savoir ?",
    },
  ]);
  protected readonly chargement = signal(false);
  protected readonly suggestions = [
    'Quels produits sont en rupture ?',
    'Quels produits sont proches du seuil ?',
    'Que me conseilles-tu pour le réassort ?',
    'Quels sont les produits les plus vendus ?',
  ];

  protected envoyer(texte: string): void {
    const question = texte.trim();
    if (!question || this.chargement()) {
      return;
    }
    this.messages.update((messages) => [
      ...messages,
      { role: 'user', texte: question },
    ]);
    this.chargement.set(true);

    this.service.demanderAssistant(question).subscribe({
      next: (reponse) => {
        this.messages.update((messages) => [
          ...messages,
          { role: 'assistant', texte: reponse.reponse },
        ]);
        this.chargement.set(false);
      },
      error: (erreur: HttpErrorResponse) => {
        this.messages.update((messages) => [
          ...messages,
          { role: 'assistant', texte: extraireMessageErreur(erreur) },
        ]);
        this.chargement.set(false);
      },
    });
  }

  protected envoyerDepuisChamp(champ: HTMLInputElement): void {
    this.envoyer(champ.value);
    champ.value = '';
  }
}
