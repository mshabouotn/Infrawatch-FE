import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Location } from '@angular/common';

import { UserService } from '../../../users/services/user.service';
import { User } from '../../../users/user.model';
import { SalleService } from '../../services/salle.service';
import { DatacenterService } from '../../services/datacenter.service';
import { DataCenter } from '../../models/datacenter.model';
import { Salle, TYPE_SALLE_OPTIONS } from '../../models/salle.model';
import { AuthService } from '../../../auth/services/auth.service';

@Component({
  selector: 'app-salle-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './salle-form.component.html',
  styleUrl: './salle-form.component.scss'
})
export class SalleFormComponent implements OnInit {
  private salleService = inject(SalleService);
  private dcService = inject(DatacenterService);
  private userService = inject(UserService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private location = inject(Location);
  private authService = inject(AuthService);

  // États existants
  isEditMode = signal(false);
  salleId = signal<number | null>(null);
  loading = signal(false);
  submitLoading = signal(false);
  selectedPhoto = signal<File | null>(null);
  photoPreview = signal<string>('');
  photoFileName = signal<string>('');

  // Nouveaux signaux pour notifications et suppression
  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');
  showDeleteModal = signal(false);
  deleteLoading = signal(false);
  private notificationTimeout: any;

  datacenters = signal<DataCenter[]>([]);
  responsables = signal<User[]>([]);
  selectedResponsableIds = signal<number[]>([]);

  typeOptions = TYPE_SALLE_OPTIONS;

  salle = signal<Salle>({
    nomSalle: '',
    dataCenterId: undefined,
    typeSalle: 'SALLE_SERVEUR',
    etatSalle: 'ACTIF',
    responsablesIds: []
  });

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.loadDatacenters();
      this.loadResponsables();
      const id = this.route.snapshot.paramMap.get('id');
      if (id) {
        this.salleId.set(+id);
        this.isEditMode.set(true);
        this.loadSalle(+id);
      }
    }
  }

  loadDatacenters(): void {
    this.dcService.findAll().subscribe({
      next: (data) => this.datacenters.set(data)
    });
  }

  loadResponsables(): void {
    this.userService.findAll().subscribe({
      next: (data) => this.responsables.set(data.filter((u: User) => u.role === 'RESPONSABLE' && u.enabled === true))
    });
  }

  loadSalle(id: number): void {
    this.loading.set(true);
    this.salleService.findById(id).subscribe({
      next: (data) => {
        this.salle.set(data);
        this.selectedResponsableIds.set(data.responsables?.map(r => r.id) || []);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.showErrorMessage('Erreur lors du chargement de la salle');
        this.router.navigate(['/salles']);
      }
    });
  }

  updateField(field: keyof Salle, value: any): void {
    this.salle.update(s => ({ ...s, [field]: value }));
  }

  toggleResponsable(id: number): void {
    this.selectedResponsableIds.update(ids =>
      ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]
    );
  }

  isResponsableSelected(id: number): boolean {
    return this.selectedResponsableIds().includes(id);
  }

  onPhotoChange(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) {
      this.selectedPhoto.set(file);
      this.photoFileName.set(file.name);
      const reader = new FileReader();
      reader.onload = (e) => this.photoPreview.set(e.target?.result as string);
      reader.readAsDataURL(file);
    }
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

  // Méthodes pour la suppression
  confirmDelete(): void {
    this.showDeleteModal.set(true);
  }

  cancelDelete(): void {
    this.showDeleteModal.set(false);
  }

  confirmDeleteAction(): void {
    if (!this.salleId()) return;

    this.showDeleteModal.set(false);
    this.deleteLoading.set(true);

    this.salleService.delete(this.salleId()!).subscribe({
      next: () => {
        this.deleteLoading.set(false);
        this.showSuccessMessage(`Salle "${this.salle().nomSalle}" supprimée avec succès`);
        setTimeout(() => {
          this.router.navigate(['/salles'], {
            queryParams: { dcId: this.salle().dataCenterId }
          });
        }, 1500);
      },
      error: (err) => {
        this.deleteLoading.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de la suppression');
      }
    });
  }

  onSubmit(): void {
    const data = this.salle();
    if (!data.nomSalle || !data.dataCenterId) {
      this.showErrorMessage('Veuillez remplir tous les champs obligatoires');
      return;
    }

    this.submitLoading.set(true);
    const payload = { ...data, responsablesIds: this.selectedResponsableIds() };

    const req = this.isEditMode() && this.salleId()
      ? this.salleService.update(this.salleId()!, payload, this.selectedPhoto() ?? undefined)
      : this.salleService.create(payload, this.selectedPhoto() ?? undefined);

    req.subscribe({
      next: () => {
        this.submitLoading.set(false);
        const action = this.isEditMode() ? 'modifiée' : 'créée';
        this.showSuccessMessage(`Salle "${data.nomSalle}" ${action} avec succès`);

        setTimeout(() => {
          if (data.dataCenterId) {
            this.router.navigate(['/salles'], {
              queryParams: {
                dcId: data.dataCenterId,
                dcName: this.datacenters().find(dc => dc.id === data.dataCenterId)?.nomDC
              }
            });
          } else {
            this.router.navigate(['/salles']);
          }
        }, 1500);
      },
      error: (err) => {
        this.submitLoading.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  cancel(): void {
    this.location.back();
  }
}
