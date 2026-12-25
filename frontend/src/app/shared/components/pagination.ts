import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  template: `
    @if (count() > pageSize()) {
      <div class="pagination">
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [disabled]="page() <= 1"
          (click)="changer.emit(page() - 1)"
        >
          Précédent
        </button>
        <span>Page {{ page() }} / {{ pages() }}</span>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [disabled]="page() >= pages()"
          (click)="changer.emit(page() + 1)"
        >
          Suivant
        </button>
      </div>
    }
  `,
})
export class PaginationComponent {
  readonly count = input(0);
  readonly page = input(1);
  readonly pageSize = input(20);
  readonly changer = output<number>();

  protected pages(): number {
    return Math.max(1, Math.ceil(this.count() / this.pageSize()));
  }
}
