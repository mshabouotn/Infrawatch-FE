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

  isEditMode = signal(false);
  salleId = signal<number | null>(null);
  loading = signal(false);
  submitLoading = signal(false);
  selectedPhoto = signal<File | null>(null);
  photoPreview = signal<string>('');
  photoFileName = signal<string>('');

  // Signal pour indiquer qu'il faut supprimer la photo existante côté serveur
  removeExistingPhoto = signal(false);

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
      } else {
        const dcId = this.getDcIdFromRoute();
        this.resetSalleForm(dcId);
      }
    }
  }

  private getDcIdFromRoute(): number | undefined {
    const dcIdParam = this.route.snapshot.paramMap.get('dcId');
    const dcIdQuery = this.route.snapshot.queryParamMap.get('dcId');
    const parsedDcId = Number(dcIdParam || dcIdQuery);
    return (dcIdParam || dcIdQuery) && Number.isFinite(parsedDcId) && parsedDcId > 0
      ? parsedDcId
      : undefined;
  }

  loadDataCenterId(): void {
    const dcIdParam = this.route.snapshot.paramMap.get('dcId');
    const dcIdQuery = this.route.snapshot.queryParamMap.get('dcId');
    const dcId = dcIdParam || dcIdQuery;
    const parsedDcId = Number(dcId);
    if (dcId && Number.isFinite(parsedDcId) && parsedDcId > 0) {
      this.updateField('dataCenterId', parsedDcId);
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

        // Afficher la photo existante
        if (data.photoSalle) {
          const photoUrl = data.photoSalle.startsWith('http')
            ? data.photoSalle
            : `http://localhost:8086/uploads/${data.photoSalle}`;
          this.photoPreview.set(photoUrl);
          this.photoFileName.set(data.photoSalle.split('/').pop() || 'photo-existante');
        }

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

  parseNullableNumber(value: string): number | undefined {
    if (value === null || value === undefined || value.trim() === '') {
      return undefined;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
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
      this.removeExistingPhoto.set(false);
      const reader = new FileReader();
      reader.onload = (e) => this.photoPreview.set(e.target?.result as string);
      reader.readAsDataURL(file);
    }
  }

  removePhoto(): void {
    const hadExistingPhoto = this.isEditMode() && !this.selectedPhoto();

    this.selectedPhoto.set(null);
    this.photoPreview.set('');
    this.photoFileName.set('');

    const fileInput = document.getElementById('photoFile') as HTMLInputElement;
    if (fileInput) fileInput.value = '';

    if (hadExistingPhoto) {
      // Marquer pour suppression côté serveur au prochain submit
      this.removeExistingPhoto.set(true);
    }
  }

  isFormValid(): boolean {
    const data = this.salle();
    if (!this.isEditMode() && !data.dataCenterId) return false;
    return !!data.nomSalle;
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

    if (!data.nomSalle) {
      this.showErrorMessage('Veuillez remplir le nom de la salle');
      return;
    }

    if (!this.isEditMode() && !data.dataCenterId) {
      this.showErrorMessage('Veuillez sélectionner un Data Center');
      return;
    }

    this.submitLoading.set(true);

    const payload: Salle = {
      nomSalle: data.nomSalle,
      dataCenterId: data.dataCenterId,
      typeSalle: data.typeSalle,
      nombreRangee: data.nombreRangee,
      etatSalle: data.etatSalle,
      dimensionLongueur: data.dimensionLongueur,
      dimensionLargeur: data.dimensionLargeur,
      dimensionHauteur: data.dimensionHauteur,
      dimensionFauxPlafondHauteur: data.dimensionFauxPlafondHauteur,
      dimensionFauxPlancherHauteur: data.dimensionFauxPlancherHauteur,
      responsablesIds: this.selectedResponsableIds(),
      // ✅ Inclus dans le JSON envoyé au backend
      removePhoto: this.removeExistingPhoto()
    };

    const req = this.isEditMode() && this.salleId()
      // ✅ 4e argument : removeExistingPhoto() passé au service
      ? this.salleService.update(this.salleId()!, payload, this.selectedPhoto() ?? undefined, this.removeExistingPhoto())
      : this.salleService.create(payload, this.selectedPhoto() ?? undefined);

    req.subscribe({
      next: () => this.handleSubmitSuccess(),
      error: (err) => this.handleSubmitError(err)
    });
  }

  private handleSubmitSuccess(): void {
    this.submitLoading.set(false);
    this.removeExistingPhoto.set(false);

    if (this.isEditMode()) {
      this.showSuccessMessage(`Salle "${this.salle().nomSalle}" modifiée avec succès`);
      setTimeout(() => {
        const dcId = this.salle().dataCenterId;
        if (dcId) {
          this.router.navigate(['/salles'], {
            queryParams: { dcId, dcName: this.datacenters().find(dc => dc.id === dcId)?.nomDC }
          });
        } else {
          this.router.navigate(['/salles']);
        }
      }, 1500);
    } else {
      this.showSuccessMessage(`Salle "${this.salle().nomSalle}" créée avec succès`);
      this.resetFormKeepLocation();
    }
  }

  private resetFormKeepLocation(): void {
    const dcId = this.salle().dataCenterId;
    this.resetSalleForm(dcId);
  }

  private handleSubmitError(err: any): void {
    this.submitLoading.set(false);
    this.showErrorMessage(err.error?.message || 'Erreur lors de l\'enregistrement');
  }

  cancel(): void {
    this.location.back();
  }

  getDataCenterName(id: number | undefined): string {
    if (!id) return 'Non défini';
    const dc = this.datacenters().find(d => d.id === id);
    return dc ? `${dc.nomDC} (${dc.codeSite})` : 'Inconnu';
  }

  resetSalleForm(dcId?: number): void {
    this.salle.set({
      nomSalle: '',
      dataCenterId: dcId,
      typeSalle: 'SALLE_SERVEUR',
      nombreRangee: undefined,
      etatSalle: 'ACTIF',
      responsablesIds: []
    });
    this.selectedResponsableIds.set([]);
    this.selectedPhoto.set(null);
    this.photoPreview.set('');
    this.photoFileName.set('');
    this.removeExistingPhoto.set(false);
  }
}
