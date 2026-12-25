import { Routes } from '@angular/router';

import { adminGuard } from './core/guards/admin.guard';
import { authGuard } from './core/guards/auth.guard';
import { MainLayout } from './layout/main-layout';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'produits',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/products/products').then((m) => m.Products),
      },
      {
        path: 'categories',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/categories/categories').then((m) => m.Categories),
      },
      {
        path: 'fournisseurs',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/suppliers/suppliers').then((m) => m.Suppliers),
      },
      {
        path: 'stock',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/stock/stock').then((m) => m.Stock),
      },
      {
        path: 'inventaires',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/inventories/inventories').then((m) => m.Inventories),
      },
      {
        path: 'ventes/liste',
        loadComponent: () =>
          import('./features/sales/sales-list').then((m) => m.SalesList),
      },
      {
        path: 'ventes/:id/recu',
        loadComponent: () =>
          import('./features/sales/receipt').then((m) => m.Receipt),
      },
      {
        path: 'ventes',
        loadComponent: () => import('./features/sales/pos').then((m) => m.Pos),
      },
      {
        path: 'caisse',
        loadComponent: () => import('./features/cash/cash').then((m) => m.Cash),
      },
      {
        path: 'alertes',
        loadComponent: () =>
          import('./features/alerts/alerts').then((m) => m.Alerts),
      },
      {
        path: 'reassort',
        loadComponent: () =>
          import('./features/reassort/reassort').then((m) => m.Reassort),
      },
      {
        path: 'assistant',
        loadComponent: () =>
          import('./features/assistant/assistant').then((m) => m.Assistant),
      },
      {
        path: 'utilisateurs',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/users/users').then((m) => m.Users),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
