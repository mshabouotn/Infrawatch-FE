import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth/services/auth.service';
import { DatacenterService } from '../datacenter/services/datacenter.service';
import { SalleService } from '../datacenter/services/salle.service';
import { UserService } from '../users/services/user.service';
import { DataCenter } from '../datacenter/models/datacenter.model';
import { Salle } from '../datacenter/models/salle.model';

@Component({
  selector: 'app-homepage',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './homepage.component.html',
  styleUrl: './homepage.component.scss'
})
export class HomepageComponent implements OnInit {
  private authService = inject(AuthService);
  private dcService = inject(DatacenterService);
  private salleService = inject(SalleService);
  private router = inject(Router);
  dcs = signal<DataCenter[]>([]);

  role = signal<string>('');
  email = signal<string>('');
  datacenters = signal<DataCenter[]>([]);
  salles = signal<Salle[]>([]);
  selectedDC = signal<DataCenter | null>(null);
  sallesForSelectedDC = signal<Salle[]>([]);
  loading = signal(true);
  loadingSalles = signal(false);
  showSallesPanel = signal(false);
  deleteLoading = signal<number | null>(null);

  // Signaux pour la modal et les notifications
  showDeleteModal = signal(false);
  dcToDelete = signal<DataCenter | null>(null);
  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');
  private notificationTimeout: any;


  totalSalles = computed(() => this.salles().length);


  // atob = ASCII to Binary (décode le base64)
    // Résultat : '{"sub":"123"}'
  //json parse  ← OBJET JAVASCRIPT UTILISABLE
  // Résultat : { sub: "123" }  ← OBJET JAVASCRIPT UTILISABLE
  ngOnInit(): void {
    const token = this.authService.getToken();
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        this.role.set(payload.role || payload.roles?.[0] || '');   // = undefined (pas d'erreur) si payload.roles nexiste pas
        this.email.set(payload.fullName || payload.sub);
      } catch {}
    }
    this.loadDatacenters();
  }

  loadDatacenters(): void {
    this.loading.set(true);
    this.dcService.findAll().subscribe({
      next: (data) => {
        this.datacenters.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });

    this.salleService.findAll().subscribe({
      next: (data) => this.salles.set(data)
    });
  }

  selectDC(dc: DataCenter): void {
    this.selectedDC.set(dc);
    this.showSallesPanel.set(true);
    this.loadingSalles.set(true);
    this.salleService.findByDC(dc.id!).subscribe({
      next: (data) => {
        this.sallesForSelectedDC.set(data);
        this.loadingSalles.set(false);
      },
      error: () => this.loadingSalles.set(false)
    });
  }

  closeSallesPanel(): void {
    this.showSallesPanel.set(false);
    this.selectedDC.set(null);
    this.sallesForSelectedDC.set([]);
  }

  isAdmin(): boolean {
    return this.role() === 'ROLE_ADMIN' || this.role() === 'ADMIN';
  }

  isResponsable(): boolean {
    return this.role() === 'ROLE_RESPONSABLE' || this.role() === 'RESPONSABLE';
  }

  isTech(): boolean {
    return this.role() === 'ROLE_VISITEUR' || this.role() === 'VISITEUR';
  }

  logout(): void {
    this.authService.logout();
  }

  getTypeSalleLabel(type: string): string {
    const labels: Record<string, string> = {
      'SALLE_SERVEUR': 'Serveur',
      'SALLE_BATTERIE': 'Batterie',
      'SALLE_ONDULEUR_AC_DC': 'Onduleur',
      'SALLE_INTERCO': 'Interco',
      'SALLE_EXTINCTION': 'Extinction',
      'SALLE_CLIMATISATION': 'Climatisation',
      'SALLE_ENERGIE': 'Énergie'
    };
    return labels[type] || type;
  }

  getNombreSallesParDC(dcId: number | undefined): number {
    if (!dcId) return 0;
    return this.salles().filter(s => s.dataCenterId === dcId).length;
  }

  // Méthodes pour la modal de confirmation
  confirmDelete(dc: DataCenter): void {
    this.dcToDelete.set(dc);
    this.showDeleteModal.set(true);
  }

  cancelDelete(): void {
    this.showDeleteModal.set(false);
    this.dcToDelete.set(null);
  }

  isValidUrl(url: string | undefined): boolean {
  if (!url) return false;
  return url.startsWith('http://') || url.startsWith('https://');
}

  // Méthode de suppression avec confirmation
  confirmDeleteAction(): void {
    const dc = this.dcToDelete();
    if (!dc || !dc.id) return;

    this.deleteLoading.set(dc.id);
    this.dcService.delete(dc.id).subscribe({
      next: () => {
        // Mettre à jour la liste
        this.datacenters.update(list => list.filter(d => d.id !== dc.id));
        this.deleteLoading.set(null);
        this.showDeleteModal.set(false);
        this.dcToDelete.set(null);

        // Afficher le message de succès
        this.showSuccessMessage(`Data center "${dc.nomDC}" supprimé avec succès`);
      },
      error: (err) => {
        this.deleteLoading.set(null);
        this.showDeleteModal.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de la suppression');
      }
    });
  }

  // Méthodes pour les notifications
  showSuccessMessage(message: string): void {
    this.notificationMessage.set(message);
    this.notificationType.set('success');
    this.showNotification.set(true);
    this.autoHideNotification();
  }

  showErrorMessage(message: string): void {
    this.notificationMessage.set(message);
    this.notificationType.set('error');
    this.showNotification.set(true);
    this.autoHideNotification();
  }

  hideNotification(): void {
    this.showNotification.set(false);
    if (this.notificationTimeout) {
      clearTimeout(this.notificationTimeout);
    }
  }

  private autoHideNotification(): void {
    if (this.notificationTimeout) {
      clearTimeout(this.notificationTimeout);
    }
    this.notificationTimeout = setTimeout(() => {
      this.hideNotification();
    }, 5000);
  }
}
