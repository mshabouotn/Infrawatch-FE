import { Component, inject, OnInit, signal, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet, RouterLink, RouterLinkActive, NavigationEnd } from '@angular/router';
import { AuthService } from '../auth/services/auth.service';
import { AlertService } from '../dashboard/service/alert.service';

import { computed } from '@angular/core';
import { filter } from 'rxjs';
import { SalleService } from '../datacenter/services/salle.service';
import { Salle } from '../datacenter/models/salle.model';

@Component({
  selector: 'app-layout',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.scss']
})
export class LayoutComponent implements OnInit {

  private authService   = inject(AuthService);
  private router        = inject(Router);
  private salleService  = inject(SalleService);
  readonly alertService = inject(AlertService);

  readonly layoutAlerts   = this.alertService.alerts;
  readonly alertCount     = this.alertService.alertCount;
  readonly alertPanelOpen = this.alertService.panelOpen;

  toggleAlertPanel()            { this.alertService.togglePanel(); }
  closeAlertPanel()             { this.alertService.closePanel(); }
  dismissLayoutAlert(i: number) { this.alertService.dismiss(i); }
  clearAllAlerts()              { this.alertService.clearAll(); }

  role         = signal<string>('');
  email        = signal<string>('');
  userName     = signal<string>('');
  userId       = signal<number | null>(null);
  mesSalles    = signal<Salle[]>([]);
  headerHidden = signal(false);
  userMenuOpen     = false;
  sidebarCollapsed = false;
  isChat = signal(false);

  ngOnInit(): void {
    this.loadUserInfo();

    this.isChat.set(this.router.url.startsWith('/chat'));
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => {
      this.isChat.set(e.urlAfterRedirects.startsWith('/chat'));
    });
  }

  private loadUserInfo(): void {
    const token = this.authService.getToken();
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        this.role.set(payload.role || payload.roles?.[0] || '');
        if (this.role() === 'RESPONSABLE') {
          this.role.set('Responsable de Salle');
        }
        this.email.set(payload.sub || '');
        const fullName = payload.fullName || payload.name || '';
        this.userName.set(fullName || 'Utilisateur');
        this.userId.set(payload.id || payload.userId || null); // ← ajouter

        // Charger les salles uniquement si RESPONSABLE
        if (this.isResponsable()) {
          this.loadMesSalles();
        }
      } catch (error) {
        console.error('Erreur lors du décodage du token', error);
        this.userName.set('Utilisateur');
      }
    }
  }

  // ← ajouter cette méthode
  private loadMesSalles(): void {
    const uid = this.userId();
    if (uid === null) return;

    this.salleService.findAll().subscribe({
      next: (salles) => {
        // Filtrer les salles où cet utilisateur est responsable
        const miennes = salles.filter(s =>
          s.responsables?.some(r => r.id === uid)
        );
        this.mesSalles.set(miennes);
      },
      error: (err) => console.error('Erreur chargement salles responsable:', err)
    });
  }

  toggleUserMenu(): void { this.userMenuOpen = !this.userMenuOpen; }
  toggleSidebar(): void  { this.sidebarCollapsed = !this.sidebarCollapsed; }

  isAdmin(): boolean {
    const r = this.role();
    return r === 'ROLE_ADMIN' || r === 'ADMIN' || r === 'SuperAdmin';
  }

  // ← ajouter
  isResponsable(): boolean {
    const r = this.role();
    return r === 'Responsable de Salle' || r === 'RESPONSABLE' || r === 'ROLE_RESPONSABLE';
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  hideHeader() { this.headerHidden.set(true); }
  showHeader()  { this.headerHidden.set(false); }
}
