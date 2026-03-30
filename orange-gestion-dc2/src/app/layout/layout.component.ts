import { Component, inject, OnInit, signal, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../auth/services/auth.service';
import { AlertService } from '../dashboard/service/alert.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  encapsulation: ViewEncapsulation.None,  // ← AJOUTÉ
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.scss']
})
export class LayoutComponent implements OnInit {

  private authService  = inject(AuthService);
  private router       = inject(Router);
  readonly alertService = inject(AlertService);

  readonly layoutAlerts   = this.alertService.alerts;
  readonly alertCount     = this.alertService.alertCount;
  readonly alertPanelOpen = this.alertService.panelOpen;

  toggleAlertPanel()            { this.alertService.togglePanel(); }
  closeAlertPanel()             { this.alertService.closePanel(); }
  dismissLayoutAlert(i: number) { this.alertService.dismiss(i); }
  clearAllAlerts()              { this.alertService.clearAll(); }

  role     = signal<string>('');
  email    = signal<string>('');
  userName = signal<string>('');
  headerHidden = signal(false);
  userMenuOpen     = false;
  sidebarCollapsed = false;

  ngOnInit(): void {
    this.loadUserInfo();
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
      } catch (error) {
        console.error('Erreur lors du décodage du token', error);
        this.userName.set('Utilisateur');
      }
    }
  }

  toggleUserMenu(): void { this.userMenuOpen = !this.userMenuOpen; }
  toggleSidebar(): void  { this.sidebarCollapsed = !this.sidebarCollapsed; }

  isAdmin(): boolean {
    const r = this.role();
    return r === 'ROLE_ADMIN' || r === 'ADMIN' || r === 'SuperAdmin';
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }


  hideHeader() {
  this.headerHidden.set(true);
}


showHeader() {
  this.headerHidden.set(false);
}
}
