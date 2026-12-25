import { Component, inject } from '@angular/core';

import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-toast-container',
  template: `
    <div class="toast-stack">
      @for (toast of notification.toasts(); track toast.id) {
        <div
          class="toast"
          [class.toast-succes]="toast.type === 'succes'"
          [class.toast-erreur]="toast.type === 'erreur'"
          [class.toast-info]="toast.type === 'info'"
        >
          <span>{{ toast.message }}</span>
          <button
            type="button"
            class="toast-close"
            (click)="notification.fermer(toast.id)"
            aria-label="Fermer"
          >
            ✕
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  protected readonly notification = inject(NotificationService);
}
