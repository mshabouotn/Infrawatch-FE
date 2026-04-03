// src/app/core/services/permission.service.ts
import { Injectable, inject } from '@angular/core';
import { AuthService } from '../auth/services/auth.service';
import { Salle } from './models/salle.model';

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private authService = inject(AuthService);

  isAdmin(): boolean {
    return this.authService.getRole() === 'ADMIN';
  }

  isRespo(): boolean {
    return this.authService.getRole() === 'RESPONSABLE';
  }

  getCurrentUserId(): number | null {
    return this.authService.getCurrentUserId();
  }

  /** Vrai si ADMIN, ou si RESPONSABLE de cette salle */
  canManageSalle(salle: Salle): boolean {
    if (this.isAdmin()) return true;
    if (!this.isRespo()) return false;
    const userId = this.getCurrentUserId();
    return salle.responsables?.some(r => r.id === userId) ?? false;
  }

  /** Pour Rangee/Rack/Serveur : on passe la salle parente */
  canManageInSalle(salleId: number | undefined, salles: Salle[]): boolean {
    if (this.isAdmin()) return true;
    if (!this.isRespo()) return false;
    const salle = salles.find(s => s.id === salleId);
    return this.canManageSalle(salle ?? {} as Salle);
  }

  /** Filtre une liste de salles selon les droits */
  filterSalles(salles: Salle[]): Salle[] {
    if (this.isAdmin()) return salles;
    if (!this.isRespo()) return salles; // VISITEUR voit tout mais ne peut rien faire
    const userId = this.getCurrentUserId();
    return salles.filter(s => s.responsables?.some(r => r.id === userId));
  }
}
