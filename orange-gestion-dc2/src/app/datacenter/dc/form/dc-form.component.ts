import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { DatacenterService } from '../../services/datacenter.service';
import { DataCenter } from '../../models/datacenter.model';
import { Location } from '@angular/common';

@Component({
  selector: 'app-dc-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dc-form.component.html',
  styleUrls: ['./dc-form.component.scss']
})
export class DcFormComponent implements OnInit {
  private dcService = inject(DatacenterService);
  private http = inject(HttpClient);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private location = inject(Location);

  isEditMode = signal(false);
  dcId = signal<number | null>(null);
  loading = signal(false);
  submitLoading = signal(false);

  selectedFiles = signal<File[]>([]);
  previewFileNames = signal<string[]>([]);

  documentsToDelete = signal<string[]>([]);

  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');
  private notificationTimeout: any;

  showDeleteModal = signal(false);

  dc = signal<DataCenter>({
    nomDC: '',
    codeSite: '',
    adressePostale: '',
    localisationGPS: '',
    capaciteTransformateur: '',
    capaciteGroupeElectrogene: '',
    capaciteCiternes: '',
    nombreSalleServeur: undefined,
    dimensionTerrain: '',
    dimensionBati: '',
    documents: [],
    planDC: '',
    dateMiseEnService: ''
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.dcId.set(+id);
      this.isEditMode.set(true);
      this.loadDC(+id);
    }
  }

  private normalizeDocuments(input?: string[] | string | null): string[] {
    if (!input) return [];

    if (Array.isArray(input)) {
      return input.filter(Boolean).map(d => d.trim()).filter(Boolean);
    }

    const value = input.trim();
    if (!value) return [];

    if (value.startsWith('[') && value.endsWith(']')) {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) {
          return parsed.filter(Boolean).map(d => String(d).trim()).filter(Boolean);
        }
      } catch {
        // fallback below
      }
    }

    return value.split(',').map(d => d.trim()).filter(Boolean);
  }

  loadDC(id: number): void {
    this.loading.set(true);
    this.dcService.findById(id).subscribe({
      next: (data) => {
        const documents = this.normalizeDocuments(data.documents as string[] | string | null);
        const normalizedData: DataCenter = {
          ...data,
          documents,
          planDC: documents[0] || ''
        };

        this.dc.set(normalizedData);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.showErrorMessage('Erreur lors du chargement du data center');
        this.router.navigate(['/datacenters']);
      }
    });
  }

  updateField(field: keyof DataCenter, value: any): void {
    this.dc.update(d => ({ ...d, [field]: value }));
  }

  onFilesChange(event: Event): void {
    const files = Array.from((event.target as HTMLInputElement).files || []);
    if (files.length === 0) return;

    this.selectedFiles.update(current => [...current, ...files]);
    this.previewFileNames.update(current => [...current, ...files.map(f => f.name)]);

    (event.target as HTMLInputElement).value = '';
  }

  removeSelectedFile(index: number): void {
    this.selectedFiles.update(files => files.filter((_, i) => i !== index));
    this.previewFileNames.update(names => names.filter((_, i) => i !== index));
  }

  markDocumentForDeletion(doc: string) {

  const updatedDocs = this.getDocuments().filter(d => d !== doc);

  this.dc.update(dc => ({
    ...dc,
    documents: updatedDocs
  }));

  this.documentsToDelete.update(list => [...list, doc]);
}

  undoDocumentDeletion(doc: string) {

  this.documentsToDelete.update(list => list.filter(d => d !== doc));

  this.dc.update(dc => ({
    ...dc,
    documents: [...(dc.documents || []), doc]
  }));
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
    this.showDeleteModal.set(false);
    this.deleteDC();
  }

  deleteDC(): void {
    const currentId = this.dcId();
    if (!currentId) return;

    this.submitLoading.set(true);
    this.dcService.delete(currentId).subscribe({
      next: () => {
        this.submitLoading.set(false);
        this.showSuccessMessage('Data center supprime avec succes');
        setTimeout(() => this.router.navigate(['/datacenters']), 1500);
      },
      error: (err) => {
        this.submitLoading.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de la suppression');
      }
    });
  }

async onSubmit(): Promise<void> {
  const data = this.dc();

  if (!data.nomDC) {
    this.showErrorMessage('Le nom du DC est requis');
    return;
  }

  this.submitLoading.set(true);

  const selectedFiles = this.selectedFiles();

  // 1️⃣ Documents existants, retirés ceux marqués pour suppression
  const existingDocs = this.normalizeDocuments(data.documents as string[] | string | null)
    .filter(doc => !this.documentsToDelete().includes(doc));

  // 2️⃣ Fusion : anciens documents restants + nouveaux fichiers
  const mergedDocuments = [
    ...existingDocs,
    ...selectedFiles.map(f => f.name)
  ];

  // 3️⃣ Mise à jour du payload local (ne contient que les fichiers à garder)
  const payload: DataCenter = {
    ...data,
    documents: mergedDocuments,
    planDC: mergedDocuments[0] || ''
  };

  // --- Appel service ---
  if (this.isEditMode() && this.dcId()) {
    this.dcService.update(
      this.dcId()!,
      payload,
      selectedFiles,
      this.documentsToDelete()
    ).subscribe({
      next: () => {
        this.submitLoading.set(false);
        this.showSuccessMessage('Data center modifié avec succès');

        // Réinitialisation des champs
        this.documentsToDelete.set([]);
        this.selectedFiles.set([]);
        this.previewFileNames.set([]);

        setTimeout(() => this.router.navigate(['/datacenters']), 1500);
      },
      error: (err) => {
        this.submitLoading.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de la modification');
      }
    });
  } else {
    this.dcService.create(payload, selectedFiles).subscribe({
      next: () => {
        this.submitLoading.set(false);
        this.showSuccessMessage('Data center créé avec succès');

        this.documentsToDelete.set([]);
        this.selectedFiles.set([]);
        this.previewFileNames.set([]);

        setTimeout(() => this.router.navigate(['/datacenters']), 1500);
      },
      error: (err) => {
        this.submitLoading.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de la création');
      }
    });
  }
}
  cancel(): void {
    this.location.back();
  }

  getDocumentUrl(doc: string): string {
    return `http://localhost:8086/uploads/${doc}`;
  }

  private async fetchExistingDocumentsAsFiles(documents: string[]): Promise<File[]> {
    const files = await Promise.all(
      documents.map(async (doc) => {
        const blob = await firstValueFrom(
          this.http.get(this.getDocumentUrl(doc), { responseType: 'blob' })
        );
        const fileName = this.getDisplayFileName(doc) || 'document';
        return new File([blob], fileName, { type: blob.type || 'application/octet-stream' });
      })
    );

    return files;
  }

  getDisplayFileName(doc: string): string {
    if (!doc) return '';
    const normalizedPath = doc.replace(/\\/g, '/');
    const rawName = normalizedPath.split('/').pop() || doc;
    return this.extractFriendlyFileName(rawName);
  }

  private extractFriendlyFileName(rawName: string): string {
    // Cas usuels de renommage backend:
    // - 1719999999999_original.pdf
    // - 1719999999999-original.pdf
    // - 550e8400-e29b-41d4-a716-446655440000_original.pdf
    // - a94a8fe5ccb19ba61c4c0873d391e987982fbbd3_original.pdf
    const patterns = [
      /^\d{10,}[_-](.+)$/i,
      /^[a-f0-9]{8,}[_-](.+)$/i,
      /^[a-f0-9]{8}-[a-f0-9-]{27,}[_-](.+)$/i
    ];

    for (const pattern of patterns) {
      const match = rawName.match(pattern);
      if (match?.[1]) return match[1];
    }

    return rawName;
  }

  hasDocuments(): boolean {
    return this.getDocuments().length > 0;
  }

  getDocuments(): string[] {
  return this.dc().documents || [];
}
}
