// src/app/guards/auth.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const authGuard: CanActivateFn = () => {
  const router = inject(Router);

  const token = localStorage.getItem('token'); // ou sessionStorage, ou ton AuthService

  if (token) {
    return true;
  }

  router.navigate(['/login']);
  return false;
};
