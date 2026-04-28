import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router, ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../../auth/services/auth.service';
import { SalleService } from '../../services/salle.service';
import { DatacenterService } from '../../services/datacenter.service';

import { Salle, TYPE_SALLE_OPTIONS } from '../../models/salle.model';
import { DataCenter } from '../../models/datacenter.model';
import { ExportExcelComponent } from '../../export-excel.component';

@Component({
  selector: 'app-salle-list',
  standalone: true,
  imports: [CommonModule, RouterLink, ExportExcelComponent, RouterModule, FormsModule],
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

  // Tri
  sortColumn = signal<string>('');
  sortDirection = signal<'asc' | 'desc'>('asc');

  // Pagination
  currentPage = signal(1);
  pageSize = signal(10);
  pageSizeOptions = [5, 10, 25, 50, 100];

  private notificationTimeout: any;

  // Tri par défaut : Data Center → Type → Nombre de rangées (décroissant) → Nom
  private defaultSortSalles(salles: Salle[]): Salle[] {
    return [...salles].sort((a, b) => {
      // 1. Trier par Data Center
      const dcA = a.nomDataCenter || '';
      const dcB = b.nomDataCenter || '';
      const dcCompare = dcA.localeCompare(dcB, 'fr', { sensitivity: 'base' });
      if (dcCompare !== 0) return dcCompare;

      // 2. Trier par Type (SALLE_SERVEUR en premier ? ou alphabétique)
      const typeA = a.typeSalle || '';
      const typeB = b.typeSalle || '';
      const typeCompare = typeA.localeCompare(typeB, 'fr', { sensitivity: 'base' });
      if (typeCompare !== 0) return typeCompare;

      // 3. Trier par Nombre de rangées (décroissant - plus grand en premier)
      const nbA = a.nombreRangee ?? 0;
      const nbB = b.nombreRangee ?? 0;
      if (nbA !== nbB) return nbB - nbA;

      // 4. Trier par Nom
      const nomA = a.nomSalle || '';
      const nomB = b.nomSalle || '';
      return nomA.localeCompare(nomB, 'fr', { sensitivity: 'base' });
    });
  }

  // Filtrage + tri
  filteredSalles = computed(() => {
    let result = this.salles().filter(salle => {
      const matchSearch = !this.searchTerm() || (salle.nomSalle || '').toLowerCase().includes(this.searchTerm().toLowerCase());
      const matchDatacenter = this.selectedDatacenter() === 'ALL' || salle.dataCenterId?.toString() === this.selectedDatacenter();
      const matchType = this.selectedType() === 'ALL' || salle.typeSalle === this.selectedType();
      const matchEtat = this.selectedEtat() === 'ALL' || salle.etatSalle === this.selectedEtat();
      return matchSearch && matchDatacenter && matchType && matchEtat;
    });

    const col = this.sortColumn();
    const dir = this.sortDirection();

    if (!col) {
      result = this.defaultSortSalles(result);
    } else {
      result = [...result].sort((a, b) => {
        let valA: any;
        let valB: any;

        switch (col) {
          case 'nomSalle':                    valA = a.nomSalle ?? ''; valB = b.nomSalle ?? ''; break;
          case 'nomDataCenter':               valA = a.nomDataCenter ?? ''; valB = b.nomDataCenter ?? ''; break;
          case 'typeSalle':                   valA = a.typeSalle ?? ''; valB = b.typeSalle ?? ''; break;
          case 'nombreRangee':                valA = a.nombreRangee ?? 0; valB = b.nombreRangee ?? 0; break;
          case 'dimensionFauxPlafondHauteur': valA = a.dimensionFauxPlafondHauteur ?? 0; valB = b.dimensionFauxPlafondHauteur ?? 0; break;
          case 'dimensionFauxPlancherHauteur': valA = a.dimensionFauxPlancherHauteur ?? 0; valB = b.dimensionFauxPlancherHauteur ?? 0; break;
          case 'etatSalle':                   valA = a.etatSalle ?? ''; valB = b.etatSalle ?? ''; break;
          default: return 0;
        }

        if (typeof valA === 'string') {
          const cmp = valA.localeCompare(valB, 'fr', { sensitivity: 'base' });
          return dir === 'asc' ? cmp : -cmp;
        }
        return dir === 'asc' ? valA - valB : valB - valA;
      });
    }

    return result;
  });

  // Pagination
  totalPages = computed(() => Math.ceil(this.filteredSalles().length / this.pageSize()));

  pages = computed(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    const pages: (number | '...')[] = [];
    if (total <= 7) {
      for (let i = 1; i <= total; i++) pages.push(i);
    } else {
      pages.push(1);
      if (current > 3) pages.push('...');
      for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
      if (current < total - 2) pages.push('...');
      pages.push(total);
    }
    return pages;
  });

  displayedSalles = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredSalles().slice(start, start + this.pageSize());
  });

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  goToPage(page: number | '...'): void {
    if (page === '...') return;
    this.currentPage.set(page);
  }

  onSort(column: string): void {
  if (this.sortColumn() === column) {
    if (this.sortDirection() === 'asc') {
      this.sortDirection.set('desc');
    } else {
      // 3ème clic → retour à l'état par défaut
      this.sortColumn.set('');
      this.sortDirection.set('asc');
    }
  } else {
    this.sortColumn.set(column);
    this.sortDirection.set('asc');
  }
}

  ngOnInit(): void {
    this.loadDatacenters();
    this.loadAllSalles();
  }

  loadDatacenters(): void {
    this.dataCenterService.findAll().subscribe({
      next: (data) => this.datacenters.set(data),
      error: (err) => console.error('Erreur chargement datacenters:', err)
    });
  }

  loadAllSalles(): void {
    this.loading.set(true);
    this.salleService.findAll().subscribe({
      next: (data) => {
        this.salles.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Erreur chargement salles:', err);
        this.showErrorMessage('Erreur lors du chargement des salles');
        this.loading.set(false);
      }
    });
  }

  isAdmin(): boolean {
    return this.authService.getRole() === 'ADMIN';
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
    if (this.notificationTimeout) clearTimeout(this.notificationTimeout);
  }

  private autoHideNotification(): void {
    if (this.notificationTimeout) clearTimeout(this.notificationTimeout);
    this.notificationTimeout = setTimeout(() => this.hideNotification(), 5000);
  }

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
