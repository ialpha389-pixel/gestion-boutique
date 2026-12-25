import { HttpInterceptorFn } from '@angular/common/http';

import { TOKEN_KEY } from '../constants';

/** Ajoute le token DRF à chaque requête vers l'API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token || !req.url.includes('/api/')) {
    return next(req);
  }
  return next(
    req.clone({ setHeaders: { Authorization: `Token ${token}` } }),
  );
};
