import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { DatacenterService } from '../../services/datacenter.service';
import { DataCenter } from '../../models/datacenter.model';
import { Location } from '@angular/common';

@Component({
  selector: 'app-dc-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dc-form.component.html',
  styleUrl: './dc-form.component.scss'
})
export class DcFormComponent implements OnInit {
  private dcService = inject(DatacenterService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private location = inject(Location);

  // États existants
  isEditMode = signal(false);
  dcId = signal<number | null>(null);
  loading = signal(false);
  submitLoading = signal(false);
  selectedFile = signal<File | null>(null);
  previewFileName = signal<string>('');

  // Nouveaux signaux pour les notifications
  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');
  private notificationTimeout: any;

  // Nouveaux signaux pour la modal de confirmation
  showDeleteModal = signal(false);

  dc = signal<DataCenter>({
    nomDC: '',
    codeSite: '',
    adressePostale: '',
    localisationGPS: '',
    capaciteTransformateur: '',
    nombreSalleServeur: undefined,
    dimensionTerrain: '',
    dimensionBati: '',
    dateMiseEnService: '',
    etat: 'ACTIF'
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.dcId.set(+id);
      this.isEditMode.set(true);
      this.loadDC(+id);
    }
  }

  loadDC(id: number): void {
    this.loading.set(true);
    this.dcService.findById(id).subscribe({
      next: (data) => {
        this.dc.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.showErrorMessage('Erreur lors du chargement du data center');
        this.router.navigate(['/datacenters']);
      }
    });
  }

  updateField(field: keyof DataCenter, value: any): void {
    this.dc.update(d => ({ ...d, [field]: value }));
  }

  onFileChange(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) {
      if (file.type !== 'application/pdf') {
        this.showErrorMessage('Seuls les fichiers PDF sont acceptés');
        return;
      }
      this.selectedFile.set(file);
      this.previewFileName.set(file.name);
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
    }, 5000); // Disparaît après 5 secondes
  }

  // Méthodes pour la modal de confirmation de suppression
  confirmDelete(): void {
    this.showDeleteModal.set(true);
  }

  cancelDelete(): void {
    this.showDeleteModal.set(false);
  }

  confirmDeleteAction(): void {
    this.showDeleteModal.set(false);
    this.deleteDC();
  }

  // Méthode de suppression
  deleteDC(): void {
    if (!this.dcId()) return;

    this.submitLoading.set(true);
    this.dcService.delete(this.dcId()!).subscribe({
      next: () => {
        this.submitLoading.set(false);
        this.showSuccessMessage('Data center supprimé avec succès');
        setTimeout(() => {
          this.router.navigate(['/datacenters']);
        }, 1500);
      },
      error: (err) => {
        this.submitLoading.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de la suppression');
      }
    });
  }

  // Méthode de soumission du formulaire
  onSubmit(): void {
    const data = this.dc();
    if (!data.nomDC) {
      this.showErrorMessage('Le nom du DC est requis');
      return;
    }
    this.submitLoading.set(true);

    const req = this.isEditMode() && this.dcId()
      ? this.dcService.update(this.dcId()!, data, this.selectedFile() ?? undefined)
      : this.dcService.create(data, this.selectedFile() ?? undefined);

    req.subscribe({
      next: () => {
        this.submitLoading.set(false);
        const action = this.isEditMode() ? 'modifié' : 'créé';
        const message = `Data center ${action} avec succès`;
        this.showSuccessMessage(message);

        setTimeout(() => {
          this.router.navigate(['/datacenters']);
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
