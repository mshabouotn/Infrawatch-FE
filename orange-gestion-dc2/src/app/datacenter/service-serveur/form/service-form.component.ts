import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Location } from '@angular/common';

import { AuthService } from '../../../auth/services/auth.service';
import { ServiceService } from '../../services/service.service';
import { Service } from '../../models/service.model';

// Palette de couleurs suggérées
const SUGGESTED_COLORS = [
  '#FF7900', // Orange Orange
  '#A885D8', // Bleu
  '#4BB4E6', // Vert
  '#FFB4E6', // Rouge
  '#FFD200', // Violet
  '#50BE87', // Ambre
  '#000000', // Cyan
  '#EC4899', // Rose
  '#84CC16', // Lime
  '#6366F1', // Indigo
  '#14B8A6', // Teal
  '#F97316', // Orange vif
  '#A855F7', // Pourpre
  '#0033da', // Vert clair
  '#64748B', // Gris ardoise
  '#DC2626', // Rouge foncé
];

@Component({
  selector: 'app-service-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './service-form.component.html',
  styleUrl: './service-form.component.scss'
})
export class ServiceFormComponent implements OnInit {
  private serviceService = inject(ServiceService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private location = inject(Location);

  isEditMode = signal(false);
  serviceId = signal<number | null>(null);
  loading = signal(false);
  submitLoading = signal(false);
  deleteLoading = signal(false);

  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');
  showDeleteModal = signal(false);
  private notificationTimeout: any;

  suggestedColors = SUGGESTED_COLORS;

  service = signal<Service>({
    nomService: '',
    couleur: '#FF7900'
  });

  ngOnInit(): void {
    // Seul l'admin peut accéder à ce formulaire
    if (!this.authService.isAuthenticated() || this.authService.getRole() !== 'ADMIN') {
      this.router.navigate(['/services']);
      return;
    }

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.serviceId.set(+id);
      this.isEditMode.set(true);
      this.loadService(+id);
    }
  }

  loadService(id: number): void {
    this.loading.set(true);
    this.serviceService.findById(id).subscribe({
      next: (data) => {
        this.service.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.showErrorMessage('Erreur lors du chargement du service');
        this.router.navigate(['/services']);
      }
    });
  }

  updateField(field: keyof Service, value: any): void {
    this.service.update(s => ({ ...s, [field]: value }));
  }

  selectColor(hex: string): void {
    this.updateField('couleur', hex);
  }

  isSelectedColor(hex: string): boolean {
    return this.service().couleur === hex;
  }

  // Luminance pour texte de l'aperçu
  getTextColor(hex: string): string {
    if (!hex) return '#000000';
    const clean = hex.replace('#', '');
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#1a1a1a' : '#ffffff';
  }

  isFormValid(): boolean {
    const s = this.service();
    return !!(s.nomService && s.nomService.trim() && s.couleur);
  }

  onSubmit(): void {
    const data = this.service();

    if (!data.nomService?.trim()) {
      this.showErrorMessage('Veuillez saisir le nom du service');
      return;
    }
    if (!data.couleur) {
      this.showErrorMessage('Veuillez choisir une couleur');
      return;
    }

    this.submitLoading.set(true);

    const payload: Service = {
      nomService: data.nomService.trim(),
      couleur: data.couleur
    };

    const req = this.isEditMode() && this.serviceId()
      ? this.serviceService.update(this.serviceId()!, payload)
      : this.serviceService.create(payload);

    req.subscribe({
      next: () => {
        this.submitLoading.set(false);
        const action = this.isEditMode() ? 'modifié' : 'créé';
        this.showSuccessMessage(`Service "${data.nomService}" ${action} avec succès`);
        setTimeout(() => this.router.navigate(['/services']), 1500);
      },
      error: (err) => {
        this.submitLoading.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  confirmDelete(): void { this.showDeleteModal.set(true); }
  cancelDelete(): void { this.showDeleteModal.set(false); }

  confirmDeleteAction(): void {
    if (!this.serviceId()) return;
    this.showDeleteModal.set(false);
    this.deleteLoading.set(true);

    this.serviceService.delete(this.serviceId()!).subscribe({
      next: () => {
        this.deleteLoading.set(false);
        this.showSuccessMessage('Service supprimé avec succès');
        setTimeout(() => this.router.navigate(['/services']), 1500);
      },
      error: (err) => {
        this.deleteLoading.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de la suppression');
      }
    });
  }

  cancel(): void { this.location.back(); }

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
}
