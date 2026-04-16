import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterModule } from '@angular/router';
import { forkJoin, catchError, of } from 'rxjs';

import { ServeurService }    from '../../services/serveur.service';
import { ServiceService }    from '../../services/service.service';
import { RackService }       from '../../services/rack.service';
import { SalleService }      from '../../services/salle.service';
import { DatacenterService } from '../../services/datacenter.service';
import { RangeeService }     from '../../services/rangee.service';

import { ServeurDTO } from '../../models/serveur.model';
import { Service }    from '../../models/service.model';
import { Rack }       from '../../models/rack.model';
import { Salle }      from '../../models/salle.model';
import { DataCenter } from '../../models/datacenter.model';
import { Rangee }     from '../../models/rangee.model';
import { ExportExcelComponent } from '../../export-excel.component';
import { AuthService } from '../../../auth/services/auth.service';
import { PermissionService } from '../../PermissionService';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-serveurs-list',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe, ExportExcelComponent, FormsModule],
  templateUrl: './serveur-list.component.html',
  styleUrls: ['./serveur-list.component.scss'],
})
export class ServeurListComponent implements OnInit {

  // ── Data ──────────────────────────────────────────────────────────────────
  serveurs    = signal<ServeurDTO[]>([]);
  services    = signal<Service[]>([]);
  racks       = signal<Rack[]>([]);
  salles      = signal<Salle[]>([]);
  rangees     = signal<Rangee[]>([]);
  datacenters = signal<DataCenter[]>([]);

  // ── État ──────────────────────────────────────────────────────────────────
  loading       = signal(true);
  deleteLoading = signal<number | null>(null);

  // ── Filtres ───────────────────────────────────────────────────────────────
  searchTerm        = signal('');
  selectedDcId      = signal<string>('ALL');
  selectedSalleId   = signal<string>('ALL');
  selectedRangeeId  = signal<string>('ALL');
  selectedRackId    = signal<string>('ALL');
  selectedServiceId = signal<string>('ALL');
  private authService = inject(AuthService);
  private readonly perm = inject(PermissionService);

  // ── Notifications ─────────────────────────────────────────────────────────
  showNotification    = signal(false);
  notificationMessage = signal('');
  notificationType    = signal<'success' | 'error'>('success');

  // ── Delete ────────────────────────────────────────────────────────────────
  showDeleteModal = signal(false);
  serveurToDelete = signal<ServeurDTO | null>(null);

  // tri
sortColumn    = signal<string>('');
sortDirection = signal<'asc' | 'desc'>('asc');
// Pagination
currentPage   = signal(1);
pageSize      = signal(10);
pageSizeOptions = [5, 10, 25, 50, 100];

totalPages = computed(() =>
  Math.ceil(this.filteredServeurs().length / this.pageSize())
);


onSort(column: string): void {
  if (this.sortColumn() === column) {
    this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
  } else {
    this.sortColumn.set(column);
    this.sortDirection.set('asc');
  }
}

  // ── Maps de lookup rapide ─────────────────────────────────────────────────
  // Clés numériques pour correspondre aux types des modèles
  private readonly rackMap    = computed(() => new Map(this.racks().map(r => [r.id, r])));
  private readonly salleMap   = computed(() => new Map(this.salles().map(s => [s.id, s])));
  private readonly serviceMap = computed(() => new Map(this.services().map(s => [String(s.id), s])));

  // ── Selects en cascade ────────────────────────────────────────────────────

  // Filtre SALLE_SERVEUR uniquement pour le select "Salle"
  filteredSalles = computed(() => {
    const serverSalles = this.salles().filter(s => s.typeSalle === 'SALLE_SERVEUR');
    return this.selectedDcId() === 'ALL'
      ? serverSalles
      : serverSalles.filter(s => String(s.dataCenterId) === this.selectedDcId());
  });

  // FIX : filtrage rangées via la chaîne DC → Salle → Rangée
  filteredRangees = computed(() => {
    const salleId = this.selectedSalleId();
    const dcId    = this.selectedDcId();

    // Priorité : salle sélectionnée → filtrer les rangées de cette salle
    if (salleId !== 'ALL') {
      return this.rangees().filter(r => String(r.salleId) === salleId);
    }

    // Sinon : DC sélectionné → remonter DC → salles → rangées
    if (dcId !== 'ALL') {
      const salleIdsOfDc = new Set(
        this.salles()
          .filter(s => String(s.dataCenterId) === dcId)
          .map(s => String(s.id))
      );
      return this.rangees().filter(r => salleIdsOfDc.has(String(r.salleId)));
    }

    return this.rangees();
  });

  // FIX : filtrage racks via cascade DC → Salle → Rangée → Rack
  filteredRacks = computed(() => {
    const dcId     = this.selectedDcId();
    const salleId  = this.selectedSalleId();
    const rangeeId = this.selectedRangeeId();

    return this.racks().filter(r => {
      // Filtre le plus précis en premier
      if (rangeeId !== 'ALL') return String(r.rangeeId) === rangeeId;
      if (salleId  !== 'ALL') return String(r.salleId)  === salleId;
      if (dcId     !== 'ALL') {
        const salle = this.salleMap().get(r.salleId!);
        return !!salle && String(salle.dataCenterId) === dcId;
      }
      return true;
    });
  });

  // ── Résolution rackId depuis uPositions ───────────────────────────────────
  private getRackIdForServeur(s: ServeurDTO): number | null {
    if ((s as any).rackId) return (s as any).rackId as number;
    const uPos = s.uPositions?.[0];
    if (uPos?.rackId) return uPos.rackId;
    return null;
  }

  displayedServeurs = computed(() => {
  const page = this.currentPage();
  const size = this.pageSize();
  const start = (page - 1) * size;
  return this.filteredServeurs().slice(start, start + size);
});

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

onPageSizeChange(size: number): void {
  this.pageSize.set(size);
  this.currentPage.set(1);
}

goToPage(page: number | '...'): void {
  if (page === '...') return;
  this.currentPage.set(page);
}

  // ── Serveurs affichés (filtrés) ───────────────────────────────────────────
 filteredServeurs  = computed(() => {
  const term     = this.searchTerm().toLowerCase().trim();
  const dcId     = this.selectedDcId();
  const salleId  = this.selectedSalleId();
  const rangeeId = this.selectedRangeeId();
  const rackId   = this.selectedRackId();
  const svcId    = this.selectedServiceId();
  const col      = this.sortColumn();
  const dir      = this.sortDirection();

  let result = this.serveurs().filter(s => {
    if (term) {
      const hay = [s.nomServeur, s.fournisseur, s.snFournisseur, s.snAudit].join(' ').toLowerCase();
      if (!hay.includes(term)) return false;
    }
    if (svcId !== 'ALL' && String(s.serviceId) !== svcId) return false;
    if (rackId !== 'ALL' && String(this.getRackIdForServeur(s)) !== rackId) return false;

    if (salleId !== 'ALL' || rangeeId !== 'ALL' || dcId !== 'ALL') {
      const sRackId = this.getRackIdForServeur(s);
      const rack    = sRackId ? this.rackMap().get(sRackId) : null;

      if (rangeeId !== 'ALL') {
        if (!rack || String(rack.rangeeId) !== rangeeId) return false;
      }
      if (salleId !== 'ALL' && (!rack || String(rack.salleId) !== salleId)) return false;
      if (dcId !== 'ALL') {
        if (!rack) return false;
        const salle = this.salleMap().get(rack.salleId!);
        if (!salle || String(salle.dataCenterId) !== dcId) return false;
      }
    }
    return true;
  });

  if (col) {
    result = [...result].sort((a, b) => {
      let valA: any;
      let valB: any;

      switch (col) {
        case 'nomServeur':       valA = a.nomServeur       ?? ''; valB = b.nomServeur       ?? ''; break;
        case 'typeEquipement':   valA = a.typeEquipement   ?? ''; valB = b.typeEquipement   ?? ''; break;
        case 'service':          valA = this.getServiceName(a) ?? ''; valB = this.getServiceName(b) ?? ''; break;
        case 'dimensionU':       valA = a.dimensionU       ?? 0;  valB = b.dimensionU       ?? 0;  break;
        case 'alimentation':     valA = a.alimentation     ?? ''; valB = b.alimentation     ?? ''; break;
        case 'typeAlimentation': valA = a.typeAlimentation ?? ''; valB = b.typeAlimentation ?? ''; break;
        case 'consommationKW':   valA = a.consommationKW   ?? 0;  valB = b.consommationKW   ?? 0;  break;
        case 'fournisseur':      valA = a.fournisseur      ?? ''; valB = b.fournisseur      ?? ''; break;
        case 'snFournisseur':    valA = a.snFournisseur    ?? ''; valB = b.snFournisseur    ?? ''; break;
        case 'snAudit':          valA = a.snAudit          ?? ''; valB = b.snAudit          ?? ''; break;
        case 'dateInstallation': valA = a.dateInstallation ?? ''; valB = b.dateInstallation ?? ''; break;
        case 'datePowerOn':      valA = a.datePowerOn      ?? ''; valB = b.datePowerOn      ?? ''; break;
        case 'datePowerOff':     valA = a.datePowerOff     ?? ''; valB = b.datePowerOff     ?? ''; break;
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

  constructor(
    private readonly serveurSvc:  ServeurService,
    private readonly serviceSvc:  ServiceService,
    private readonly rackSvc:     RackService,
    private readonly salleSvc:    SalleService,
    private readonly dcSvc:       DatacenterService,
    private readonly rangeeSvc:   RangeeService,
  ) {}

  ngOnInit(): void { this.loadAll(); }

  private loadAll(): void {
    this.loading.set(true);
    forkJoin({
      serveurs:    this.serveurSvc.findAll().pipe(catchError(err => { console.error('serveurs:', err); return of([] as ServeurDTO[]); })),
      services:    this.serviceSvc.findAll().pipe(catchError(() => of([] as Service[]))),
      racks:       this.rackSvc.findAll().pipe(catchError(err => { console.error('racks:', err); return of([] as Rack[]); })),
      salles:      this.salleSvc.findAll().pipe(catchError(err => { console.error('salles:', err); return of([] as Salle[]); })),
      rangees:     this.rangeeSvc.findAll().pipe(catchError(err => { console.error('rangees:', err); return of([] as Rangee[]); })),
      datacenters: this.dcSvc.findAll().pipe(catchError(err => { console.error('dc:', err); return of([] as DataCenter[]); })),
    }).subscribe({
      next: ({ serveurs, services, racks, salles, rangees, datacenters }) => {
        this.serveurs.set(serveurs);
        this.services.set(services);
        this.racks.set(racks);
        this.salles.set(salles);
        this.rangees.set(rangees);
        this.datacenters.set(datacenters);
        this.loading.set(false);
        console.log(`Serveurs: ${serveurs.length}, Racks: ${racks.length}, Salles: ${salles.length}, Rangées: ${rangees.length}, DC: ${datacenters.length}`);
      },
      error: err => {
        console.error('loadAll fatal:', err);
        this.notify('Erreur lors du chargement', 'error');
        this.loading.set(false);
      }
    });
  }

  // ── Handlers filtres cascade ──────────────────────────────────────────────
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
  onRackChange(val: string):   void { this.selectedRackId.set(val);
    this.currentPage.set(1);
   }
  onServiceFilterChange(val: string): void { this.selectedServiceId.set(val);
    this.currentPage.set(1);
   }

  // ── Helpers affichage ─────────────────────────────────────────────────────
  getServiceName(s: ServeurDTO): string | null {
    if (s.serviceId == null) return null;
    return this.serviceMap().get(String(s.serviceId))?.nomService ?? null;
  }

  getServiceColor(s: ServeurDTO): string {
    return this.serviceMap().get(String(s.serviceId))?.couleur ?? '#e2e8f0';
  }

  getServiceTextColor(s: ServeurDTO): string {
    return this.isLightColor(this.getServiceColor(s)) ? '#1a202c' : '#ffffff';
  }

  private isLightColor(hex: string): boolean {
    const c = hex.replace('#', '');
    const r = Number.parseInt(c.substring(0, 2), 16);
    const g = Number.parseInt(c.substring(2, 4), 16);
    const b = Number.parseInt(c.substring(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 128;
  }

  getUPositionsSorted(s: ServeurDTO): { rackId?: number; numeroU: number; etat: string }[] {
    return [...(s.uPositions ?? [])].sort((a, b) => a.numeroU - b.numeroU);
  }

  getEtatClass(etat: string): string {
    const map: Record<string, string> = {
      'OCCUPE':  'badge-occupe',
      'LIBRE':   'badge-libre',
      'RESERVE': 'badge-reserve',
    };
    return map[etat] ?? 'badge-default';
  }

  // ── Delete ────────────────────────────────────────────────────────────────
  confirmDelete(s: ServeurDTO): void { this.serveurToDelete.set(s); this.showDeleteModal.set(true); }
  cancelDelete():               void { this.showDeleteModal.set(false); this.serveurToDelete.set(null); }

  confirmDeleteAction(): void {
    const s = this.serveurToDelete();
    if (!s?.id) return;
    this.deleteLoading.set(s.id);
    this.serveurSvc.delete(s.id).subscribe({
      next: () => {
        this.serveurs.update(list => list.filter(x => x.id !== s.id));
        this.notify(`Serveur "${s.nomServeur}" supprimé`, 'success');
        this.deleteLoading.set(null);
        this.cancelDelete();
      },
      error: () => {
        this.notify('Erreur lors de la suppression', 'error');
        this.deleteLoading.set(null);
      },
    });
  }

  hideNotification(): void { this.showNotification.set(false); }

  private notify(msg: string, type: 'success' | 'error'): void {
    this.notificationMessage.set(msg);
    this.notificationType.set(type);
    this.showNotification.set(true);
    setTimeout(() => this.showNotification.set(false), 4000);
  }



  getTypeEquipementLabel(type: string): string {
  const labels: Record<string, string> = {
    SERVEUR:          'Serveur',
    SWITCH:           'Switch',
    FIREWALL:         'Firewall',
    ROUTEUR:          'Routeur',
    STOCKAGE:         'Stockage',
    PDU_ALIMENTATION: 'PDU_Alim.',
    BRASSAGE:         'Brassage',
    PASSAGE_CABLE:    'Passage câble',
    FAN:              'Fan',
    RESERVE:          'Réservé',
  };
  return labels[type] ?? type;
}



isAdmin  = () => this.perm.isAdmin();
isRespo  = () => this.perm.isRespo();

canManageServeur(serveur: ServeurDTO): boolean {
  const rackId = this.getRackIdForServeur(serveur);
  const rack   = rackId ? this.rackMap().get(rackId) : null;
  return this.perm.canManageInSalle(rack?.salleId, this.salles());
}
}
