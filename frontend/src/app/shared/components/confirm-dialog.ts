import { Component, inject } from '@angular/core';

import { ConfirmService } from '../../core/services/confirm.service';

@Component({
  selector: 'app-confirm-dialog',
  template: `
    @if (confirm.etat(); as etat) {
      <div class="modal-backdrop">
        <div class="modal modal-sm">
          <header class="modal-header">
            <h3>{{ etat.titre }}</h3>
          </header>
          <div class="modal-body">
            <p>{{ etat.message }}</p>
            <div class="modal-actions">
              <button
                type="button"
                class="btn btn-secondary"
                (click)="confirm.repondre(false)"
              >
                Annuler
              </button>
              <button
                type="button"
                class="btn btn-danger"
                (click)="confirm.repondre(true)"
              >
                {{ etat.libelleConfirmer }}
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  protected readonly confirm = inject(ConfirmService);
}
