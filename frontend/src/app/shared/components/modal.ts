import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-modal',
  template: `
    @if (ouvert()) {
      <div class="modal-backdrop" (click)="fermer.emit()">
        <div class="modal" (click)="$event.stopPropagation()">
          <header class="modal-header">
            <h3>{{ titre() }}</h3>
            <button
              type="button"
              class="icon-btn"
              (click)="fermer.emit()"
              aria-label="Fermer"
            >
              ✕
            </button>
          </header>
          <div class="modal-body">
            <ng-content />
          </div>
        </div>
      </div>
    }
  `,
})
export class ModalComponent {
  readonly titre = input('');
  readonly ouvert = input(false);
  readonly fermer = output<void>();
}
