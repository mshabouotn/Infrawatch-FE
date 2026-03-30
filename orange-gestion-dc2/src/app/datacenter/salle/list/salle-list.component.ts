import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router, ActivatedRoute, RouterModule } from '@angular/router';

import { AuthService } from '../../../auth/services/auth.service';
import { SalleService } from '../../services/salle.service';
import { DatacenterService } from '../../services/datacenter.service';

import { Salle, TYPE_SALLE_OPTIONS } from '../../models/salle.model';
import { DataCenter } from '../../models/datacenter.model';
import { ExportExcelComponent } from '../../export-excel.component';

@Component({
  selector: 'app-salle-list',
  standalone: true,
  imports: [CommonModule, RouterLink,ExportExcelComponent,RouterModule],
  templateUrl: './salle-list.component.html',
  styleUrl: './salle-list.component.scss'
})
export class SalleListComponent implements OnInit {
  private salleService = inject(SalleService);
  private authService = inject(AuthService);
  private dataCenterService = inject(DatacenterService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  // Données
  salles = signal<Salle[]>([]);
  datacenters = signal<DataCenter[]>([]);

  // États de chargement
  loading = signal(true);
  deleteLoading = signal<number | null>(null);

  // Filtres
  searchTerm = signal('');
  selectedDatacenter = signal('ALL');
  selectedType = signal('ALL');
  selectedEtat = signal('ALL');

  // Options
  typeOptions = TYPE_SALLE_OPTIONS;

  // Notifications
  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');

  // Modal de suppression
  showDeleteModal = signal(false);
  salleToDelete = signal<Salle | null>(null);

  private notificationTimeout: any;

  // Filtrage combiné - AFFICHE TOUTES LES SALLES avec filtres optionnels
  filteredSalles = computed(() => {
    return this.salles().filter(salle => {
      // Filtre par recherche textuelle (nom de la salle)
      const matchSearch = !this.searchTerm() ||
                         (salle.nomSalle || '').toLowerCase().includes(this.searchTerm().toLowerCase());

      // Filtre par datacenter (optionnel)
      const matchDatacenter = this.selectedDatacenter() === 'ALL' ||
                             salle.dataCenterId?.toString() === this.selectedDatacenter();

      // Filtre par type (optionnel)
      const matchType = this.selectedType() === 'ALL' ||
                       salle.typeSalle === this.selectedType();

      // Filtre par état (optionnel)
      const matchEtat = this.selectedEtat() === 'ALL' ||
                       salle.etatSalle === this.selectedEtat();

      return matchSearch && matchDatacenter && matchType && matchEtat;
    });
  });

  ngOnInit(): void {
    this.loadDatacenters();
    this.loadAllSalles(); // TOUJOURS charger toutes les salles
  }

  loadDatacenters(): void {
    this.dataCenterService.findAll().subscribe({
      next: (data) => {
        console.log('Datacenters chargés:', data);
        this.datacenters.set(data);
      },
      error: (err) => console.error('Erreur chargement datacenters:', err)
    });
  }

  loadAllSalles(): void {
    this.loading.set(true);
    this.salleService.findAll().subscribe({
      next: (data) => {
        console.log('Salles chargées:', data);
        const sorted = [...data].sort((a, b) => {
          const aId = a.id ?? Number.MAX_SAFE_INTEGER;
          const bId = b.id ?? Number.MAX_SAFE_INTEGER;
          return aId - bId;
        });
        this.salles.set(sorted);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Erreur chargement salles:', err);
        this.showErrorMessage('Erreur lors du chargement des salles');
        this.loading.set(false);
      }
    });
  }

  // ✅ MÉTHODE CORRIGÉE pour vérifier si l'utilisateur est ADMIN
  isAdmin(): boolean {
    const role = this.authService.getRole();
    console.log('Rôle utilisateur:', role); // Pour déboguer
    return role === 'ADMIN';
  }

  getActiveSallesCount(): number {
    return this.salles().filter(s => s.etatSalle === 'ACTIF').length;
  }

  getTypeLabel(type: string): string {
    const option = this.typeOptions.find(t => t.value === type);
    return option?.label || type;
  }

  getImageUrl(photoSalle: string): string {
    if (!photoSalle) return '';
    if (photoSalle.startsWith('http')) return photoSalle;
    return `http://localhost:8086/uploads/${photoSalle}`;
  }

  getMoreResponsablesTooltip(responsables: any[]): string {
    return responsables.map(r => r.username || r.email || 'Responsable').join(', ');
  }

  // ✅ MÉTHODE UTILITAIRE pour le tooltip des responsables
  getResponsableTitle(responsable: any): string {
    return responsable.email || responsable.username || 'Responsable';
  }

  goBack(): void {
    this.router.navigate(['/home']);
  }

  logout(): void {
    this.authService.logout();
  }

  // Gestion des notifications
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

  // Gestion de la suppression
  confirmDelete(salle: Salle): void {
    this.salleToDelete.set(salle);
    this.showDeleteModal.set(true);
  }

  cancelDelete(): void {
    this.showDeleteModal.set(false);
    this.salleToDelete.set(null);
  }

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
        this.showSuccessMessage(`Salle "${salle.nomSalle}" supprimée avec succès`);
        this.salleToDelete.set(null);
      },
      error: (err) => {
        this.deleteLoading.set(null);
        this.showDeleteModal.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de la suppression');
        this.salleToDelete.set(null);
      }
    });
  }
}
