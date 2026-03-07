import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
//Autoriser seulement les utilisateurs avec le rôle ADMIN a utiliser dans routes
export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const hasToken = !!authService.getToken();
  const role = authService.getRole();

  if (hasToken && role === 'ADMIN') {
    return true;
  }

  router.navigate(['/login']);
  return false;
};
