import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { AuthService } from '../../../auth/services/auth.service';
import { DatacenterService } from '../../services/datacenter.service';
import { DataCenter } from '../../models/datacenter.model';
import { Salle } from '../../models/salle.model';
import { SalleService } from '../../services/salle.service';

@Component({
  selector: 'app-dc-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dc-list.component.html',
  styleUrl: './dc-list.component.scss'
})
export class DcListComponent implements OnInit {
  private dcService = inject(DatacenterService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private salleService = inject(SalleService);

  datacenters = signal<DataCenter[]>([]);
  loading = signal(true);
  deleteLoading = signal<number | null>(null);
  searchTerm = signal('');
  selectedEtat = signal('ALL');
  allSalles = signal<Salle[]>([]);
  salles = signal<Salle[]>([]);

  // Nouveaux signaux pour la modal et les notifications
  showDeleteModal = signal(false);
  dcToDelete = signal<DataCenter | null>(null);
  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');
  private notificationTimeout: any;

  filteredDCs = computed(() => {
    return this.datacenters().filter(dc => {
      const matchSearch = dc.nomDC.toLowerCase().includes(this.searchTerm().toLowerCase()) ||
        (dc.codeSite || '').toLowerCase().includes(this.searchTerm().toLowerCase());
      const matchEtat = this.selectedEtat() === 'ALL' || dc.etat === this.selectedEtat();
      return matchSearch && matchEtat;
    });
  });

  isAdmin(): boolean {
    const role = this.authService.getRole();
    return role === 'ADMIN' || role === 'ROLE_ADMIN';
  }

  ngOnInit(): void {
    this.loadDCs();
    this.loadSalles();
  }

  loadSalles(): void {
    this.salleService.findAll().subscribe({
      next: (data) => {
        console.log('Salles reçues:', data);
        this.salles.set(data);
      },
      error: (err) => {
        console.error('Erreur chargement salles', err);
      }
    });
  }

  loadDCs(): void {
    this.loading.set(true);
    this.dcService.findAll().subscribe({
      next: (data) => {
        this.datacenters.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  viewSalles(dc: DataCenter): void {
    this.router.navigate(['/salles'], { queryParams: { dcId: dc.id, dcName: dc.nomDC } });
  }

  getPdfUrl(planDC: string): string {
    return `http://localhost:8086/uploads/${planDC}`;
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
    }, 5000); // Disparaît après 5 secondes
  }

  getNombreSallesParDC(dcId: number | undefined): number {
    if (!dcId) return 0;
    return this.salles().filter(s => s.dataCenterId === dcId).length;
  }

  logout(): void {
    this.authService.logout();
  }

  goHome(): void {
    this.router.navigate(['/home']);
  }
}
