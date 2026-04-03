import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { AuthService } from '../../../auth/services/auth.service';
import { DatacenterService } from '../../services/datacenter.service';
import { DataCenter } from '../../models/datacenter.model';
import { Salle } from '../../models/salle.model';
import { SalleService } from '../../services/salle.service';
import { ExportExcelComponent } from '../../export-excel.component';

@Component({
  selector: 'app-dc-list',
  standalone: true,
  imports: [CommonModule, RouterLink,ExportExcelComponent],
  templateUrl: './dc-list.component.html',
  styleUrls: ['./dc-list.component.scss']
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
  sortColumn    = signal<string>('');
sortDirection = signal<'asc' | 'desc'>('asc');

onSort(column: string): void {
  if (this.sortColumn() === column) {
    this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
  } else {
    this.sortColumn.set(column);
    this.sortDirection.set('asc');
  }
}

  // Modal et notifications
  showDeleteModal = signal(false);
  dcToDelete = signal<DataCenter | null>(null);
  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');
  private notificationTimeout: any;

  filteredDCs = computed(() => {
  const col = this.sortColumn();
  const dir = this.sortDirection();

  let result = this.datacenters().filter(dc => {
    return (dc.nomDC || '').toLowerCase().includes(this.searchTerm().toLowerCase()) ||
           (dc.codeSite || '').toLowerCase().includes(this.searchTerm().toLowerCase());
  });

  if (col) {
    result = [...result].sort((a, b) => {
      let valA: any;
      let valB: any;

      switch (col) {
        case 'nomDC':                      valA = a.nomDC                      ?? ''; valB = b.nomDC                      ?? ''; break;
        case 'codeSite':                   valA = a.codeSite                   ?? ''; valB = b.codeSite                   ?? ''; break;
        case 'adressePostale':             valA = a.adressePostale             ?? ''; valB = b.adressePostale             ?? ''; break;
        case 'capaciteTransformateur':     valA = a.capaciteTransformateur     ?? 0;  valB = b.capaciteTransformateur     ?? 0;  break;
        case 'capaciteGroupeElectrogene':  valA = a.capaciteGroupeElectrogene  ?? 0;  valB = b.capaciteGroupeElectrogene  ?? 0;  break;
        case 'capaciteCiternes':           valA = a.capaciteCiternes           ?? 0;  valB = b.capaciteCiternes           ?? 0;  break;
        case 'nombreSalleServeur':         valA = a.nombreSalleServeur         ?? 0;  valB = b.nombreSalleServeur         ?? 0;  break;
        case 'dimensionTerrain':           valA = a.dimensionTerrain           ?? 0;  valB = b.dimensionTerrain           ?? 0;  break;
        case 'dimensionBati':              valA = a.dimensionBati              ?? 0;  valB = b.dimensionBati              ?? 0;  break;
        case 'dateMiseEnService':          valA = a.dateMiseEnService          ?? ''; valB = b.dateMiseEnService          ?? ''; break;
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

  ngOnInit(): void {
    this.loadDCs();
    this.loadSalles();
  }

  // ── Récupération des DCs et salles ──
  loadDCs(): void {
    this.loading.set(true);
    this.dcService.findAll().subscribe({
      next: (data) => {
        this.datacenters.set(data);
        this.loading.set(false);
      },
      error: () => {
        // Fallback pour les roles non-admin si /datacenters est refuse :
        // reconstruire une liste minimale des DC a partir des salles visibles.
        this.salleService.findAll().subscribe({
          next: (salles) => {
            const unique = new Map<number, DataCenter>();

            for (const s of salles) {
              if (!s.dataCenterId) continue;
              if (!unique.has(s.dataCenterId)) {
                unique.set(s.dataCenterId, {
                  id: s.dataCenterId,
                  nomDC: (s.nomDataCenter || `DataCenter #${s.dataCenterId}`).trim(),
                  nombreSalleServeur: 0
                });
              }
            }

            this.datacenters.set(Array.from(unique.values()));
            this.loading.set(false);
          },
          error: () => this.loading.set(false)
        });
      }
    });
  }

  loadSalles(): void {
    this.salleService.findAll().subscribe({
      next: (data) => this.salles.set(data),
      error: (err) => console.error('Erreur chargement salles', err)
    });
  }

  // ── Navigation ──
  viewSalles(dc: DataCenter): void {
    this.router.navigate(['/salles'], { queryParams: { dcId: dc.id, dcName: dc.nomDC } });
  }

  goHome(): void {
    this.router.navigate(['/home']);
  }

  logout(): void {
    this.authService.logout();
  }

  // ── PDF ──
  private normalizeDocuments(input?: string[] | string | null): string[] {
    if (!input) return [];

    if (Array.isArray(input)) {
      return input.filter(Boolean).map(d => d.trim()).filter(Boolean);
    }

    return input
      .split(',')
      .map(d => d.trim())
      .filter(Boolean);
  }

  getDocumentCount(documents?: string[] | string | null): number {
    return this.normalizeDocuments(documents).length;
  }

  getDocumentsList(documents?: string[] | string | null): string[] {
    return this.normalizeDocuments(documents);
  }

  getFirstDocument(documents?: string[] | string | null): string | null {
    const normalized = this.normalizeDocuments(documents);
    return normalized.length > 0 ? normalized[0] : null;
  }

  getDocumentFileName(document?: string | null): string {
    if (!document) return 'document';
    const clean = document.split('?')[0].replace(/\\/g, '/');
    const parts = clean.split('/');
    const rawName = parts[parts.length - 1] || 'document';
    return this.extractFriendlyFileName(rawName);
  }

  private extractFriendlyFileName(rawName: string): string {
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

  getdocumentsUrl(document?: string | null): string | null {
    if (!document) return null;
    return `http://localhost:8086/uploads/${document}`;
  }

  isValidUrl(url?: string): boolean {
    if (!url) return false;
    return url.startsWith('http://') || url.startsWith('https://');
  }

  // ── Modal de suppression ──
  confirmDelete(dc: DataCenter): void {
    this.dcToDelete.set(dc);
    this.showDeleteModal.set(true);
  }

  cancelDelete(): void {
    this.showDeleteModal.set(false);
    this.dcToDelete.set(null);
  }

  confirmDeleteAction(): void {
    const dc = this.dcToDelete();
    if (!dc?.id) return;

    this.deleteLoading.set(dc.id);
    this.dcService.delete(dc.id).subscribe({
      next: () => {
        this.datacenters.update(list => list.filter(d => d.id !== dc.id));
        this.deleteLoading.set(null);
        this.showDeleteModal.set(false);
        this.dcToDelete.set(null);
        this.showSuccessMessage(`Data center "${dc.nomDC}" supprimé avec succès`);
      },
      error: (err) => {
        this.deleteLoading.set(null);
        this.showDeleteModal.set(false);
        this.showErrorMessage(err.error?.message || 'Erreur lors de la suppression');
      }
    });
  }

  // ── Notifications ──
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

  // ── Utilitaires ──
  isAdmin(): boolean {
    const role = this.authService.getRole();
    return role === 'ADMIN' || role === 'ROLE_ADMIN';
  }

  getNombreSallesParDC(dcId?: number): number {
    if (!dcId) return 0;
    return this.salles().filter(s => s.dataCenterId === dcId).length;
  }


}
