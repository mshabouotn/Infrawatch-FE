// ── rack-list.component.ts ───────────────────────────────────────────────────

import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin, catchError, of } from 'rxjs';

import { RackService }       from '../services/rack.service';
import { RangeeService }     from '../services/rangee.service';
import { DatacenterService } from '../services/datacenter.service';
import { SalleService }      from '../services/salle.service';
import { AuthService }       from '../../auth/services/auth.service';

import { ALIMENTATION_RACK_OPTIONS, ETAT_RACK_OPTIONS, Rack } from '../models/rack.model';
import { DataCenter } from '../models/datacenter.model';
import { Salle }      from '../models/salle.model';
import { Rangee }     from '../models/rangee.model';
import { ExportExcelComponent } from '../export-excel.component';
import { PermissionService } from '../PermissionService';

@Component({
  selector: 'app-rack-list',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, ExportExcelComponent],
  templateUrl: './rack-list.component.html',
  styleUrls: ['./rack-list.component.scss']
})
export class RackListComponent implements OnInit {

  private readonly rackService    = inject(RackService);
  private readonly rangeeService  = inject(RangeeService);
  private readonly dcService      = inject(DatacenterService);
  private readonly salleService   = inject(SalleService);
  private readonly authService    = inject(AuthService);
  private readonly perm           = inject(PermissionService);

  racks       = signal<Rack[]>([]);
  datacenters = signal<DataCenter[]>([]);
  salles      = signal<Salle[]>([]);
  rangees     = signal<Rangee[]>([]);

  filteredSalles  = signal<Salle[]>([]);
  filteredRangees = signal<Rangee[]>([]);

  loading       = signal(false);
  deleteLoading = signal<number | null>(null);

  selectedDcId     = signal<string>('ALL');
  selectedSalleId  = signal<string>('ALL');
  selectedRangeeId = signal<string>('ALL');
  selectedEtat     = signal<string>('ALL');
  searchTerm       = signal('');

  showNotification    = signal(false);
  notificationMessage = signal('');
  notificationType    = signal<'success' | 'error'>('success');
  private notificationTimeout: ReturnType<typeof setTimeout> | null = null;

  showDeleteModal = signal(false);
  rackToDelete    = signal<Rack | null>(null);

  sortColumn    = signal<string>('');
  sortDirection = signal<'asc' | 'desc'>('asc');

  // ── Pagination ────────────────────────────────────────────────────────────
  currentPage     = signal(1);
  pageSize        = signal(10);
  pageSizeOptions = [5, 10, 25, 50, 100];

  totalPages = computed(() =>
    Math.ceil(this.filteredRacks().length / this.pageSize())
  );

  pages = computed(() => {
    const total   = this.totalPages();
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

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  goToPage(page: number | '...'): void {
    if (page === '...') return;
    this.currentPage.set(page);
  }

  readonly alimentationOptions = ALIMENTATION_RACK_OPTIONS;
  readonly etatOptions         = ETAT_RACK_OPTIONS;

  isAdmin  = () => this.perm.isAdmin();
  isRespo  = () => this.perm.isRespo();

  canManageRack(rack: Rack): boolean {
    return this.perm.canManageInSalle(rack.salleId, this.salles());
  }

  // ── Tri alphabétique des rangées ──────────────────────────────────────────
  private sortedRangees(list: Rangee[]): Rangee[] {
    return [...list].sort((a, b) =>
      (a.nom || '').localeCompare(b.nom || '', 'fr', { sensitivity: 'base' })
    );
  }

  // ── Computed : tous les racks filtrés + triés ─────────────────────────────
  filteredRacks = computed(() => {
    const term     = this.searchTerm().toLowerCase();
    const dcId     = this.selectedDcId();
    const salleId  = this.selectedSalleId();
    const rangeeId = this.selectedRangeeId();
    const etat     = this.selectedEtat();
    const col      = this.sortColumn();
    const dir      = this.sortDirection();

    let result = this.racks().filter(rack => {
      if (term) {
        const hay = `${rack.nomRack ?? ''} ${rack.numeroRack ?? ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      if (dcId     !== 'ALL' && String(rack.dataCenterId) !== dcId)   return false;
      if (salleId  !== 'ALL' && String(rack.salleId)      !== salleId)  return false;
      if (rangeeId !== 'ALL' && String(rack.rangeeId)     !== rangeeId) return false;
      if (etat     !== 'ALL' && rack.etat !== etat) return false;
      return true;
    });

    if (!col) {
      result = this.defaultSortRacks(result);
    } else {
      result = [...result].sort((a, b) => {
        let valA: any;
        let valB: any;
        switch (col) {
          case 'nomRack':          valA = a.nomRack          ?? ''; valB = b.nomRack          ?? ''; break;
          case 'dataCenterId':     valA = a.nomDataCenter    ?? ''; valB = b.nomDataCenter    ?? ''; break;
          case 'salleId':          valA = a.nomSalle         ?? ''; valB = b.nomSalle         ?? ''; break;
          case 'rangeeId':         valA = a.nomRangee        ?? ''; valB = b.nomRangee        ?? ''; break;
          case 'numeroRack':       valA = a.numeroRack       ?? 0;  valB = b.numeroRack       ?? 0;  break;
          case 'nomService':       valA = a.nomService       ?? ''; valB = b.nomService       ?? ''; break;
          case 'etat':             valA = a.etat             ?? ''; valB = b.etat             ?? ''; break;
          case 'nombreU':          valA = a.nombreU          ?? 0;  valB = b.nombreU          ?? 0;  break;
          case 'alimentation':     valA = a.alimentation     ?? ''; valB = b.alimentation     ?? ''; break;
          case 'fournisseur':      valA = a.fournisseur      ?? ''; valB = b.fournisseur      ?? ''; break;
          case 'dateInstallation': valA = a.dateInstallation ?? ''; valB = b.dateInstallation ?? ''; break;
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

  // ── Computed : page courante ──────────────────────────────────────────────
  displayedRacks = computed(() => {
    const page  = this.currentPage();
    const size  = this.pageSize();
    const start = (page - 1) * size;
    return this.filteredRacks().slice(start, start + size);
  });

  ngOnInit(): void {
    this.loadAll();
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
  private loadAll(): void {
    this.loading.set(true);

    forkJoin({
      racks:       this.rackService.findAll().pipe(catchError(err => { console.error('racks:', err); return of([] as Rack[]); })),
      datacenters: this.dcService.findAll().pipe(catchError(err => { console.error('dc:', err); return of([] as DataCenter[]); })),
      salles:      this.salleService.findAll().pipe(catchError(err => { console.error('salles:', err); return of([] as Salle[]); })),
      rangees:     this.rangeeService.findAll().pipe(catchError(err => { console.error('rangees:', err); return of([] as Rangee[]); })),
    }).subscribe({
      next: ({ racks, datacenters, salles, rangees }) => {
        this.racks.set(racks);
        this.datacenters.set(datacenters);
        this.salles.set(salles);
        this.rangees.set(rangees);

        const serverSalles = salles.filter(s => s.typeSalle === 'SALLE_SERVEUR');
        this.filteredSalles.set(serverSalles);

        const serverSalleIds = serverSalles.map(s => s.id);
        this.filteredRangees.set(
          this.sortedRangees(
            rangees.filter(r => r.salleId && serverSalleIds.includes(r.salleId))
          )
        );

        this.loading.set(false);
      },
      error: err => {
        console.error('forkJoin fatal:', err);
        this.showErrorMessage('Erreur lors du chargement');
        this.loading.set(false);
      }
    });
  }

  // ── Cascade ───────────────────────────────────────────────────────────────
  onDcChange(dcId: string): void {
    this.selectedDcId.set(dcId);
    this.selectedSalleId.set('ALL');
    this.selectedRangeeId.set('ALL');
    this.currentPage.set(1);

    const salles = this.salles().filter(s =>
      s.typeSalle === 'SALLE_SERVEUR' &&
      (dcId === 'ALL' || String(s.dataCenterId) === dcId)
    );
    this.filteredSalles.set(salles);

    this.filteredRangees.set(
      this.sortedRangees(
        dcId === 'ALL'
          ? this.rangees()
          : this.rangees().filter(r =>
              r.dataCenterId != null && String(r.dataCenterId) === dcId
            )
      )
    );
  }

  onSalleChange(salleId: string): void {
    this.selectedSalleId.set(salleId);
    this.selectedRangeeId.set('ALL');
    this.currentPage.set(1);

    if (salleId === 'ALL') {
      const dcId = this.selectedDcId();
      this.filteredRangees.set(
        this.sortedRangees(
          dcId === 'ALL'
            ? this.rangees()
            : this.rangees().filter(r =>
                r.dataCenterId != null && String(r.dataCenterId) === dcId
              )
        )
      );
    } else {
      this.filteredRangees.set(
        this.sortedRangees(
          this.rangees().filter(r =>
            r.salleId != null && String(r.salleId) === salleId
          )
        )
      );
    }
  }

  onRangeeChange(rangeeId: string): void {
    this.selectedRangeeId.set(rangeeId);
    this.currentPage.set(1);
  }

  onEtatChange(etat: string): void {
    this.selectedEtat.set(etat);
    this.currentPage.set(1);
  }

  getAlimentationLabel(val: string): string {
    return this.alimentationOptions.find(a => a.value === val)?.label ?? val;
  }

  getEtatLabel(etat: string | undefined): string {
    if (!etat) return 'Libre';
    return this.etatOptions.find(e => e.value === etat)?.label ?? etat;
  }

  getDataCenterLabel(rack: Rack): string { return rack.nomDataCenter ?? '-'; }
  getSalleLabel(rack: Rack):      string { return rack.nomSalle      ?? '-'; }
  getRangeeLabel(rack: Rack):     string { return rack.nomRangee     ?? '-'; }

  // ── Delete ────────────────────────────────────────────────────────────────
  confirmDelete(rack: Rack): void { this.rackToDelete.set(rack); this.showDeleteModal.set(true); }
  cancelDelete():  void { this.showDeleteModal.set(false); this.rackToDelete.set(null); }

  confirmDeleteAction(): void {
    const rack = this.rackToDelete();
    if (!rack?.id) return;
    this.deleteLoading.set(rack.id);
    this.rackService.delete(rack.id).subscribe({
      next: () => {
        this.racks.update(list => list.filter(r => r.id !== rack.id));
        this.deleteLoading.set(null);
        this.showDeleteModal.set(false);
        this.rackToDelete.set(null);
        this.showSuccessMessage(`Rack "${rack.nomRack ?? rack.numeroRack}" supprimé`);
      },
      error: err => {
        this.deleteLoading.set(null);
        this.showDeleteModal.set(false);
        this.rackToDelete.set(null);
        this.showErrorMessage(err?.error?.message ?? 'Erreur suppression');
      }
    });
  }

  showSuccessMessage(msg: string): void {
    this.notificationMessage.set(msg);
    this.notificationType.set('success');
    this.showNotification.set(true);
    this.autoHideNotification();
  }

  showErrorMessage(msg: string): void {
    this.notificationMessage.set(msg);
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

  getServiceTextColor(couleur?: string | null): string {
    if (!couleur) return '#1a202c';
    const c = couleur.replace('#', '');
    const r = parseInt(c.substring(0, 2), 16);
    const g = parseInt(c.substring(2, 4), 16);
    const b = parseInt(c.substring(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 128 ? '#1a202c' : '#ffffff';
  }

  private defaultSortRacks(racks: Rack[]): Rack[] {
    return [...racks].sort((a, b) => {
      const dcCompare = (a.nomDataCenter || '').localeCompare(b.nomDataCenter || '', 'fr', { sensitivity: 'base' });
      if (dcCompare !== 0) return dcCompare;

      const salleCompare = (a.nomSalle || '').localeCompare(b.nomSalle || '', 'fr', { sensitivity: 'base' });
      if (salleCompare !== 0) return salleCompare;

      const rangeeCompare = (a.nomRangee || '').localeCompare(b.nomRangee || '', 'fr', { sensitivity: 'base' });
      if (rangeeCompare !== 0) return rangeeCompare;

      const numA = a.numeroRack || 0;
      const numB = b.numeroRack || 0;
      return numA - numB;
    });
  }
}
