import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, catchError, throwError } from 'rxjs';
import { LoginRequest, LoginResponse } from '../../users/user.model';
import { isPlatformBrowser } from '@angular/common';

@Injectable({ providedIn: 'root' })
export class AuthService {

  private http = inject(HttpClient);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);

  private readonly API_URL = 'http://localhost:8086/api/auth';
  private isBrowser = isPlatformBrowser(this.platformId);


  isAuthenticated = signal(false);

  constructor() {
    // lecture SÉCURISÉE après initialisation
    if (this.isBrowser) {
      this.isAuthenticated.set(!!localStorage.getItem('token'));
    }
  }

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.API_URL}/login`, credentials).pipe(
      tap(response => {
        if (this.isBrowser) {
          localStorage.setItem('token', response.token);
        }
        this.isAuthenticated.set(true);
      }),
      catchError(this.handleError)
    );
  }

  logout(): void {
    if (this.isBrowser) {
      localStorage.removeItem('token');
    }
    this.isAuthenticated.set(false);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    if (!this.isBrowser) return null;
    return localStorage.getItem('token');
  }

  getCurrentUser(): any {
  const token = this.getToken();
  if (!token) return null;

  try {
    const payload = JSON.parse(atob(token.split('.')[1]));

    return {
      id: payload.id,
      fullName: payload.fullName,
      email: payload.sub,     // généralement le username/email est dans "sub"
      role: payload.role?.replace('ROLE_', '')
    };

  } catch {
    return null;
  }
}

  private handleError(error: HttpErrorResponse) {
    return throwError(() => error);
  }
  /*getRole(): 'ADMIN' | 'RESPONSABLE' | 'TECH' | null {
  const token = this.getToken();
  if (!token) return null;

  const payload = JSON.parse(atob(token.split('.')[1]));
  return payload.role ?? null;
}*/
forgotPassword(email: string) {
  return this.http.post('http://localhost:8086/api/auth/forgot-password', { email });
}
//http://192.168.1.14:8080/api/auth/reset-password
resetPassword(token: string, password: string) {
  return this.http.post('http://localhost:8086/api/auth/reset-password', { token, password });
}
  getRole(): string {
    const token = this.getToken();
    if (!token) return '';
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      // Handles both ROLE_ADMIN and ADMIN formats
      const role = payload.role || payload.roles?.[0] || '';
      return role.replace('ROLE_', '');
    } catch {
      return '';
    }
  }

  redirectByRole(): void {
    const role = this.getRole();
    switch (role) {
      case 'ADMIN': this.router.navigate(['/home']); break;
      case 'RESPONSABLE': this.router.navigate(['/home']); break;
      case 'VISITEUR': this.router.navigate(['/home']); break;
      default: this.router.navigate(['/login']);
    }
  }


  getCurrentUserId(): number | null {
  const user = this.getCurrentUser();
  return user?.id ?? null;
}

}
