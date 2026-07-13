import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/services/auth.service';


export const roleGuard = (allowedRoles: string[]): CanActivateFn => {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const token = authService.getToken();
    if (!token) {
      router.navigate(['/login']);
      return false;
    }

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const role = payload.role;

      if (allowedRoles.includes(role)) {
        return true;
      }

      router.navigate(['/unauthorized']); // ou '/dashboard', '/home', etc.
      return false;
    } catch {
      router.navigate(['/login']);
      return false;
    }
  };
};
