import {
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { TOKEN_KEY, USER_KEY } from '../constants';
import { extraireMessageErreur } from '../error.utils';
import { NotificationService } from '../services/notification.service';

/** Affiche les erreurs API et gère l'expiration du token. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notification = inject(NotificationService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        if (!req.url.includes('/accounts/login/')) {
          void router.navigate(['/login']);
        }
      } else {
        notification.erreur(extraireMessageErreur(error));
      }
      return throwError(() => error);
    }),
  );
};
