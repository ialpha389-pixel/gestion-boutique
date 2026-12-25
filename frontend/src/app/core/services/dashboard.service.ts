import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { DashboardAdmin, DashboardVendeur } from '../models/models';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly api = inject(ApiService);

  admin(): Observable<DashboardAdmin> {
    return this.api.get<DashboardAdmin>('dashboard/admin/');
  }

  vendeur(): Observable<DashboardVendeur> {
    return this.api.get<DashboardVendeur>('dashboard/vendeur/');
  }
}
