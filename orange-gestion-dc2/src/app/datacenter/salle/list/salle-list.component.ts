import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';

import { AuthService } from '../../../auth/services/auth.service';
import { SalleService } from '../../services/salle.service';
import { Salle, TYPE_SALLE_OPTIONS } from '../../models/salle.model';

@Component({
  selector: 'app-salle-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './salle-list.component.html',
  styleUrl: './salle-list.component.scss'
})
export class SalleListComponent implements OnInit {
  private salleService = inject(SalleService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  salles = signal<Salle[]>([]);
  loading = signal(true);
  deleteLoading = signal<number | null>(null);
  searchTerm = signal('');
  selectedType = signal('ALL');
  selectedEtat = signal('ALL');
  dcId = signal<number | null>(null);
  dcName = signal<string>('');

  // ===== NOUVELLE PARTIE AJOUTÉE POUR LA SUPPRESSION =====
  showDeleteModal = signal(false);
  salleToDelete = signal<Salle | null>(null);
  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');
  private notificationTimeout: any;
  // ===== FIN DE LA PARTIE AJOUTÉE =====

  typeOptions = TYPE_SALLE_OPTIONS;

  filteredSalles = computed(() => {
    return this.salles().filter(s => {
      const matchSearch = (s.nomSalle || '').toLowerCase().includes(this.searchTerm().toLowerCase());
      const matchType = this.selectedType() === 'ALL' || s.typeSalle === this.selectedType();
      const matchEtat = this.selectedEtat() === 'ALL' || s.etatSalle === this.selectedEtat();
      return matchSearch && matchType && matchEtat;
    });
  });

  isAdmin(): boolean {
    const r = this.authService.getRole();
    return r === 'ADMIN' || r === 'ROLE_ADMIN';
  }

  ngOnInit(): void {
    const dcId = this.route.snapshot.queryParamMap.get('dcId');
    const dcName = this.route.snapshot.queryParamMap.get('dcName');
    if (dcId) {
      this.dcId.set(+dcId);
      this.dcName.set(dcName || '');
      this.loadSallesByDC(+dcId);
    } else {
      this.loadAllSalles();
    }
  }

  loadAllSalles(): void {
    this.loading.set(true);
    this.salleService.findAll().subscribe({
      next: (data) => { this.salles.set(data); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  loadSallesByDC(dcId: number): void {
    this.loading.set(true);
    this.salleService.findByDC(dcId).subscribe({
      next: (data) => { this.salles.set(data); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  // ===== NOUVELLE PARTIE AJOUTÉE POUR LA SUPPRESSION =====
  // Méthodes pour la modal de confirmation
  confirmDelete(salle: Salle): void {
    this.salleToDelete.set(salle);
    this.showDeleteModal.set(true);
  }

  cancelDelete(): void {
    this.showDeleteModal.set(false);
    this.salleToDelete.set(null);
  }

  // Méthode de suppression avec confirmation
  confirmDeleteAction(): void {
    const salle = this.salleToDelete();
    if (!salle || !salle.id) return;

    this.deleteLoading.set(salle.id);
    this.salleService.delete(salle.id).subscribe({
      next: () => {
        // Mettre à jour la liste
        this.salles.update(list => list.filter(s => s.id !== salle.id));
        this.deleteLoading.set(null);
        this.showDeleteModal.set(false);
        this.salleToDelete.set(null);

        // Afficher le message de succès
        this.showSuccessMessage(`Salle "${salle.nomSalle}" supprimée avec succès`);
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
  // ===== FIN DE LA PARTIE AJOUTÉE =====

  getTypeLabel(type: string): string {
    return TYPE_SALLE_OPTIONS.find(t => t.value === type)?.label || type;
  }

  getImageUrl(photoSalle: string): string {
    // photoSalle est le chemin relatif stocké par le backend, ex: "salles/photo.jpg"
    return `http://localhost:8086/uploads/${photoSalle}`;
  }

  goBack(): void {
    if (this.dcId()) {
      this.router.navigate(['/datacenters']);
    } else {
      this.router.navigate(['/home']);
    }
  }

  selectedImage: string | null = null;

  openImageModal(url: string) {
    this.selectedImage = url;
  }

  closeImageModal() {
    this.selectedImage = null;
  }

  logout(): void { this.authService.logout(); }
}
