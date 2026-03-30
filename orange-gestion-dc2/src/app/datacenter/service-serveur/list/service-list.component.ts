import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../../auth/services/auth.service';
import { ServiceService } from '../../services/service.service';
import { Service } from '../../models/service.model';
import { ExportExcelComponent } from '../../export-excel.component';

@Component({
  selector: 'app-service-list',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule,ExportExcelComponent],
  templateUrl: './service-list.component.html',
  styleUrl: './service-list.component.scss'
})
export class ServiceListComponent implements OnInit {
  private serviceService = inject(ServiceService);
  private authService = inject(AuthService);

  services = signal<Service[]>([]);
  loading = signal(true);
  deleteLoading = signal<number | null>(null);
  searchTerm = signal('');

  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');
  private notificationTimeout: any;

  showDeleteModal = signal(false);
  serviceToDelete = signal<Service | null>(null);

  filteredServices = computed(() => {
    const term = this.searchTerm().toLowerCase();
    if (!term) return this.services();
    return this.services().filter(s =>
      (s.nomService || '').toLowerCase().includes(term)
    );
  });

  ngOnInit(): void {
    this.loadServices();
  }

  loadServices(): void {
    this.loading.set(true);
    this.serviceService.findAll().subscribe({
      next: (data) => {
        this.services.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.showErrorMessage('Erreur lors du chargement des services');
        this.loading.set(false);
      }
    });
  }

  isAdmin(): boolean {
    return this.authService.getRole() === 'ADMIN';
  }

  // Calcule si la couleur de fond est sombre → texte blanc, sinon texte noir
  getTextColor(hex: string): string {
    if (!hex) return '#000000';
    const clean = hex.replace('#', '');
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    // Luminance relative
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#1a1a1a' : '#ffffff';
  }

  // Couleur de fond semi-transparente pour la ligne
  getRowBackground(hex: string): string {
    if (!hex) return 'transparent';
    return hex + '22'; // 13% opacité
  }

  // Couleur pleine pour le badge nom de service
  getBadgeStyle(hex: string): { [key: string]: string } {
    if (!hex) return {};
    return {
      'background-color': hex,
      'color': this.getTextColor(hex),
      'border': `2px solid ${hex}`
    };
  }

  confirmDelete(service: Service): void {
    this.serviceToDelete.set(service);
    this.showDeleteModal.set(true);
  }

  cancelDelete(): void {
    this.showDeleteModal.set(false);
    this.serviceToDelete.set(null);
  }

  confirmDeleteAction(): void {
    const service = this.serviceToDelete();
    if (!service?.id) return;

    this.deleteLoading.set(service.id);
    this.serviceService.delete(service.id).subscribe({
      next: () => {
        this.services.update(list => list.filter(s => s.id !== service.id));
        this.deleteLoading.set(null);
        this.showDeleteModal.set(false);
        this.showSuccessMessage(`Service "${service.nomService}" supprimé avec succès`);
        this.serviceToDelete.set(null);
      },
      error: (err) => {
        this.deleteLoading.set(null);
        this.showDeleteModal.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de la suppression');
        this.serviceToDelete.set(null);
      }
    });
  }

  showSuccessMessage(msg: string): void {
    this.notificationMessage.set(msg);
    this.notificationType.set('success');
    this.showNotification.set(true);
    this.autoHide();
  }

  showErrorMessage(msg: string): void {
    this.notificationMessage.set(msg);
    this.notificationType.set('error');
    this.showNotification.set(true);
    this.autoHide();
  }

  hideNotification(): void {
    this.showNotification.set(false);
    if (this.notificationTimeout) clearTimeout(this.notificationTimeout);
  }

  private autoHide(): void {
    if (this.notificationTimeout) clearTimeout(this.notificationTimeout);
    this.notificationTimeout = setTimeout(() => this.hideNotification(), 5000);
  }

   isRespo(): boolean {
    const role = this.authService.getRole();
    console.log('Rôle utilisateur:', role); // Pour déboguer
    return role === 'RESPONSABLE';
  }
}
