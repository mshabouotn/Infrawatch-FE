import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin, catchError, of } from 'rxjs';
import { PduService } from './pdu.service';
import { DatacenterService } from '../datacenter/services/datacenter.service';
import { SalleService } from '../datacenter/services/salle.service';
import { RangeeService } from '../datacenter/services/rangee.service';
import { RackService } from '../datacenter/services/rack.service';
import { PermissionService } from '../datacenter/PermissionService';
import { AuthService } from '../auth/services/auth.service';
import { PDU } from './pdu.model';
import { DataCenter } from '../datacenter/models/datacenter.model';
import { Salle } from '../datacenter/models/salle.model';
import { Rangee } from '../datacenter/models/rangee.model';
import { Rack } from '../datacenter/models/rack.model';


@Component({
  selector: 'app-pdu-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './list.component.html',
  styleUrls: ['./list.component.scss'],
})
export class PduListComponent implements OnInit {

  private readonly pduSvc    = inject(PduService);
  private readonly dcSvc     = inject(DatacenterService);
  private readonly salleSvc  = inject(SalleService);
  private readonly rangeeSvc = inject(RangeeService);
  private readonly rackSvc   = inject(RackService);
  private readonly perm      = inject(PermissionService);
  private readonly authService = inject(AuthService);

  // ── Data ──────────────────────────────────────────────────────────────────
  pdus        = signal<PDU[]>([]);
  datacenters = signal<DataCenter[]>([]);
  salles      = signal<Salle[]>([]);
  rangees     = signal<Rangee[]>([]);
  racks       = signal<Rack[]>([]);

  // ── State ─────────────────────────────────────────────────────────────────
  loading       = signal(true);
  deleteLoading = signal<number | null>(null);
  showDeleteModal  = signal(false);
  pduToDelete      = signal<PDU | null>(null);
  showNotification    = signal(false);
  notificationMessage = signal('');
  notificationType    = signal<'success' | 'error'>('success');

  // ── Filtres ───────────────────────────────────────────────────────────────
  selectedDcId     = signal<string>('ALL');
  selectedSalleId  = signal<string>('ALL');
  selectedRangeeId = signal<string>('ALL');
  selectedRackId   = signal<string>('ALL');

  // ── Tri ───────────────────────────────────────────────────────────────────
  sortColumn    = signal<string>('');
  sortDirection = signal<'asc' | 'desc'>('asc');

  // ── Pagination ────────────────────────────────────────────────────────────
  currentPage     = signal(1);
  pageSize        = signal(10);
  pageSizeOptions = [5, 10, 25, 50, 100];

  totalPages = computed(() =>
    Math.ceil(this.filteredPdus().length / this.pageSize())
  );

  // ── Maps lookup ───────────────────────────────────────────────────────────
  private readonly rackMap  = computed(() => new Map(this.racks().map(r => [r.id, r])));
  private readonly salleMap = computed(() => new Map(this.salles().map(s => [s.id, s])));

  // ── Numérotation dynamique des PDU par rack (Ligne 1, Ligne 2, ...) ──────
  // Regroupe les PDU par rackId, triés par id croissant, et attribue
  // un numéro de ligne séquentiel à chacun au sein de son rack.
  private readonly ligneMap = computed(() => {
    const map = new Map<number, number>();
    const groups = new Map<number, PDU[]>();

    for (const p of this.pdus()) {
      if (p.rackId == null || p.id == null) continue;
      if (!groups.has(p.rackId)) groups.set(p.rackId, []);
      groups.get(p.rackId)!.push(p);
    }

    for (const list of groups.values()) {
      const sorted = [...list].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
      sorted.forEach((p, index) => map.set(p.id!, index + 1));
    }

    return map;
  });

  getLigne(p: PDU): number | null {
    return p.id != null ? (this.ligneMap().get(p.id) ?? null) : null;
  }

  // ── Selects cascade ───────────────────────────────────────────────────────
  filteredSalles = computed(() => {
    const base = this.salles().filter(s => s.typeSalle === 'SALLE_SERVEUR');
    return this.selectedDcId() === 'ALL' ? base
      : base.filter(s => String(s.dataCenterId) === this.selectedDcId());
  });

  filteredRangees = computed(() => {
    const salleId = this.selectedSalleId();
    const dcId    = this.selectedDcId();

    let rangees: Rangee[];
    if (salleId !== 'ALL') {
      rangees = this.rangees().filter(r => String(r.salleId) === salleId);
    } else if (dcId !== 'ALL') {
      const salleIdsOfDc = new Set(
        this.salles()
          .filter(s => String(s.dataCenterId) === dcId)
          .map(s => String(s.id))
      );
      rangees = this.rangees().filter(r => salleIdsOfDc.has(String(r.salleId)));
    } else {
      rangees = this.rangees();
    }

    return [...rangees].sort((a, b) =>
      (a.nom ?? '').localeCompare(b.nom ?? '', 'fr', { sensitivity: 'base' })
    );
  });

  filteredRacks = computed(() => {
    const rangeeId = this.selectedRangeeId();
    const salleId  = this.selectedSalleId();
    return this.racks().filter(r => {
      if (rangeeId !== 'ALL') return String(r.rangeeId) === rangeeId;
      if (salleId  !== 'ALL') return String(r.salleId)  === salleId;
      return true;
    });
  });

  // ── PDU filtrés + triés ───────────────────────────────────────────────────
  filteredPdus = computed(() => {
    const rackId   = this.selectedRackId();
    const rangeeId = this.selectedRangeeId();
    const salleId  = this.selectedSalleId();
    const dcId     = this.selectedDcId();
    const col      = this.sortColumn();
    const dir      = this.sortDirection();

    let result = this.pdus().filter(p => {
      const rack = p.rackId ? this.rackMap().get(p.rackId) : null;
      if (rackId   !== 'ALL' && String(p.rackId) !== rackId) return false;
      if (rangeeId !== 'ALL') {
        if (!rack || String(rack.rangeeId) !== rangeeId) return false;
      }
      if (salleId !== 'ALL') {
        if (!rack || String(rack.salleId) !== salleId) return false;
      }
      if (dcId !== 'ALL') {
        if (!rack) return false;
        const salle = this.salleMap().get(rack.salleId!);
        if (!salle || String(salle.dataCenterId) !== dcId) return false;
      }
      return true;
    });

    if (col) {
      result = [...result].sort((a, b) => {
        let valA: any;
        let valB: any;
        switch (col) {
          case 'datacenter':   valA = this.getDcName(a);    valB = this.getDcName(b);    break;
          case 'salle':        valA = this.getSalleName(a); valB = this.getSalleName(b); break;
          case 'rangee':       valA = this.getRangeeName(a);valB = this.getRangeeName(b);break;
          case 'rack':         valA = a.nomRack ?? (a.numeroRack != null ? 'Rack #' + a.numeroRack : ''); valB = b.nomRack ?? (b.numeroRack != null ? 'Rack #' + b.numeroRack : ''); break;
          case 'ligne':        valA = this.getLigne(a) ?? 0; valB = this.getLigne(b) ?? 0; break;
          case 'typeCourant':  valA = a.typeCourant  ?? ''; valB = b.typeCourant  ?? ''; break;
          case 'amperageA':    valA = a.amperage_a   ?? 0;  valB = b.amperage_a   ?? 0;  break;
          case 'amperageB':    valA = a.amperage_b   ?? 0;  valB = b.amperage_b   ?? 0;  break;
          case 'phasage':      valA = a.phasage      ?? ''; valB = b.phasage      ?? ''; break;
          case 'puissance':    valA = a.puissance    ?? 0;  valB = b.puissance    ?? 0;  break;
          default: return 0;
        }
        if (typeof valA === 'string') {
          const cmp = valA.localeCompare(valB, 'fr', { sensitivity: 'base' });
          return dir === 'asc' ? cmp : -cmp;
        }
        return dir === 'asc' ? valA - valB : valB - valA;
      });
    } else {
      // tri par défaut : DC → Salle → Rangée → Rack → Ligne
      result = [...result].sort((a, b) => {
        const cmpDc = this.getDcName(a).localeCompare(this.getDcName(b), 'fr', { sensitivity: 'base' });
        if (cmpDc !== 0) return cmpDc;
        const cmpSalle = this.getSalleName(a).localeCompare(this.getSalleName(b), 'fr', { sensitivity: 'base' });
        if (cmpSalle !== 0) return cmpSalle;
        const cmpRangee = this.getRangeeName(a).localeCompare(this.getRangeeName(b), 'fr', { sensitivity: 'base' });
        if (cmpRangee !== 0) return cmpRangee;
        const cmpRack = (a.numeroRack ?? 0) - (b.numeroRack ?? 0);
        if (cmpRack !== 0) return cmpRack;
        return (this.getLigne(a) ?? 0) - (this.getLigne(b) ?? 0);
      });
    }

    return result;
  });

  // ── Pagination ────────────────────────────────────────────────────────────
  displayedPdus = computed(() => {
    const page  = this.currentPage();
    const size  = this.pageSize();
    const start = (page - 1) * size;
    return this.filteredPdus().slice(start, start + size);
  });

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

  onSort(column: string): void {
    if (this.sortColumn() === column) {
      if (this.sortDirection() === 'asc') {
        this.sortDirection.set('desc');
      } else {
        this.sortColumn.set('');
        this.sortDirection.set('asc');
      }
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  goToPage(page: number | '...'): void {
    if (page === '...') return;
    this.currentPage.set(page);
  }

  // ── Helpers affichage ─────────────────────────────────────────────────────
  getDcName(p: PDU): string {
    const rack = p.rackId ? this.rackMap().get(p.rackId) : null;
    const salle = rack?.salleId ? this.salleMap().get(rack.salleId) : null;
    return salle?.dataCenterId
      ? (this.datacenters().find(d => d.id === salle.dataCenterId)?.nomDC ?? '-')
      : '-';
  }

  getSalleName(p: PDU): string {
    const rack = p.rackId ? this.rackMap().get(p.rackId) : null;
    return rack?.salleId ? (this.salleMap().get(rack.salleId)?.nomSalle ?? '-') : '-';
  }

  getRangeeName(p: PDU): string {
    const rack = p.rackId ? this.rackMap().get(p.rackId) : null;
    return rack?.rangeeId
      ? (this.rangees().find(r => r.id === rack.rangeeId)?.nom ?? '-')
      : '-';
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit(): void { this.loadAll(); }

  private loadAll(): void {
    this.loading.set(true);
    forkJoin({
      pdus:        this.pduSvc.findAll().pipe(catchError(() => of([] as PDU[]))),
      datacenters: this.dcSvc.findAll().pipe(catchError(() => of([] as DataCenter[]))),
      salles:      this.salleSvc.findAll().pipe(catchError(() => of([] as Salle[]))),
      rangees:     this.rangeeSvc.findAll().pipe(catchError(() => of([] as Rangee[]))),
      racks:       this.rackSvc.findAll().pipe(catchError(() => of([] as Rack[]))),
    }).subscribe({
      next: ({ pdus, datacenters, salles, rangees, racks }) => {
        this.pdus.set(pdus);
        this.datacenters.set(datacenters);
        this.salles.set(salles);
        this.rangees.set(rangees);
        this.racks.set(racks);
        this.loading.set(false);
      },
      error: () => {
        this.notify('Erreur lors du chargement', 'error');
        this.loading.set(false);
      }
    });
  }

  // ── Filtres cascade ───────────────────────────────────────────────────────
  onDcChange(val: string): void {
    this.selectedDcId.set(val);
    this.selectedSalleId.set('ALL');
    this.selectedRangeeId.set('ALL');
    this.selectedRackId.set('ALL');
    this.currentPage.set(1);
  }
  onSalleChange(val: string): void {
    this.selectedSalleId.set(val);
    this.selectedRangeeId.set('ALL');
    this.selectedRackId.set('ALL');
    this.currentPage.set(1);
  }
  onRangeeChange(val: string): void {
    this.selectedRangeeId.set(val);
    this.selectedRackId.set('ALL');
    this.currentPage.set(1);
  }
  onRackChange(val: string): void {
    this.selectedRackId.set(val);
    this.currentPage.set(1);
  }

  // ── Delete ────────────────────────────────────────────────────────────────
  confirmDelete(p: PDU): void { this.pduToDelete.set(p); this.showDeleteModal.set(true); }
  cancelDelete():         void { this.pduToDelete.set(null); this.showDeleteModal.set(false); }

  confirmDeleteAction(): void {
    const p = this.pduToDelete();
    if (!p?.id) return;
    this.deleteLoading.set(p.id);
    this.pduSvc.delete(p.id).subscribe({
      next: () => {
        this.pdus.update(list => list.filter(x => x.id !== p.id));
        this.notify(`PDU "IT Power ${this.getLigne(p)}" supprimé`, 'success');
        this.deleteLoading.set(null);
        this.cancelDelete();
      },
      error: () => {
        this.notify('Erreur lors de la suppression', 'error');
        this.deleteLoading.set(null);
      }
    });
  }

  // ── Permissions ───────────────────────────────────────────────────────────
  isAdmin = () => this.perm.isAdmin();

  private getCurrentRole(): string | null {
    const token = this.authService.getToken();
    if (!token) return null;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.role ?? null;
    } catch {
      return null;
    }
  }

  /** Autorise la gestion des PDU (ajout/modif/suppression) pour ADMIN et RESPONSABLE_ENVIRONNEMENT */
  canManagePdu = (): boolean => {
    const role = this.getCurrentRole();
    return this.perm.isAdmin() || role === 'RESPONSABLE_ENVIRONNEMENT';
  };

  hideNotification(): void { this.showNotification.set(false); }

  private notify(msg: string, type: 'success' | 'error'): void {
    this.notificationMessage.set(msg);
    this.notificationType.set(type);
    this.showNotification.set(true);
    setTimeout(() => this.showNotification.set(false), 4000);
  }
}
