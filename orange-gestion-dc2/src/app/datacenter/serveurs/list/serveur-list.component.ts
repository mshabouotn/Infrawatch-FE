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

@Component({
  selector: 'app-serveurs-list',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe,ExportExcelComponent],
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

  // ── Notifications ─────────────────────────────────────────────────────────
  showNotification    = signal(false);
  notificationMessage = signal('');
  notificationType    = signal<'success' | 'error'>('success');

  // ── Delete ────────────────────────────────────────────────────────────────
  showDeleteModal = signal(false);
  serveurToDelete = signal<ServeurDTO | null>(null);



  // ── Maps de lookup rapide ─────────────────────────────────────────────────
  private readonly rackMap    = computed(() => new Map(this.racks().map(r => [r.id, r])));
  private readonly salleMap   = computed(() => new Map(this.salles().map(s => [s.id, s])));
  private readonly serviceMap = computed(() => new Map(this.services().map(s => [String(s.id), s])));
  // ── Selects en cascade ────────────────────────────────────────────────────

  // FIX : filtre SALLE_SERVEUR uniquement pour le select "Salle"
  filteredSalles = computed(() => {
    const serverSalles = this.salles().filter(s => s.typeSalle === 'SALLE_SERVEUR');
    return this.selectedDcId() === 'ALL'
      ? serverSalles
      : serverSalles.filter(s => String(s.dataCenterId) === this.selectedDcId());
  });

  filteredRangees = computed(() => {
    const salleId = this.selectedSalleId();
    const dcId    = this.selectedDcId();
    if (salleId === 'ALL' && dcId === 'ALL') return this.rangees();
    if (salleId !== 'ALL') return this.rangees().filter(r => r.salleId != null && String(r.salleId) === salleId);
    return this.rangees().filter(r => r.dataCenterId != null && String(r.dataCenterId) === dcId);
  });

  filteredRacks = computed(() =>
    this.racks().filter(r => {
      if (this.selectedSalleId()  !== 'ALL' && String(r.salleId)  !== this.selectedSalleId())  return false;
      if (this.selectedRangeeId() !== 'ALL' && String(r.rangeeId) !== this.selectedRangeeId()) return false;
      return true;
    })
  );

  // ── Résolution rackId depuis uPositions ───────────────────────────────────
  private getRackIdForServeur(s: ServeurDTO): number | null {
    if ((s as any).rackId) return (s as any).rackId as number;
    // rackId est à plat dans UPositionDTO grâce au toDTO() côté Spring
    const uPos = s.uPositions?.[0];
    if (uPos?.rackId) return uPos.rackId;
    return null;
  }

  // ── Serveurs affichés (filtrés) ───────────────────────────────────────────
  displayedServeurs = computed(() => {
    const term    = this.searchTerm().toLowerCase().trim();
    const dcId    = this.selectedDcId();
    const salleId = this.selectedSalleId();
    const rackId  = this.selectedRackId();
    const svcId   = this.selectedServiceId();

    return this.serveurs().filter(s => {
      if (term) {
        const hay = [s.nomServeur, s.fournisseur, s.snFournisseur, s.snAudit].join(' ').toLowerCase();
        if (!hay.includes(term)) return false;
      }
      if (svcId !== 'ALL' && String(s.serviceId) !== svcId) return false;
      if (rackId !== 'ALL' && String(this.getRackIdForServeur(s)) !== rackId) return false;
      if (salleId !== 'ALL' || dcId !== 'ALL') {
        const sRackId = this.getRackIdForServeur(s);
        const rack    = sRackId ? this.rackMap().get(sRackId) : null;
        if (salleId !== 'ALL' && (!rack || String(rack.salleId) !== salleId)) return false;
        if (dcId !== 'ALL') {
          if (!rack) return false;
          const salle = this.salleMap().get(rack.salleId!);
          if (!salle || String(salle.dataCenterId) !== dcId) return false;
        }
      }
      return true;
    });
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
        console.log('Services reçus:', services);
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

    this.serveurs().forEach(s => {
  console.log('Serveur:', s.nomServeur, 'serviceId:', s.serviceId);
});

console.log('ServiceMap keys:', Array.from(this.serviceMap().keys()));
  }

  // ── Handlers filtres cascade ──────────────────────────────────────────────
  onDcChange(val: string): void {
    this.selectedDcId.set(val);
    this.selectedSalleId.set('ALL');
    this.selectedRangeeId.set('ALL');
    this.selectedRackId.set('ALL');
  }
  onSalleChange(val: string): void {
    this.selectedSalleId.set(val);
    this.selectedRangeeId.set('ALL');
    this.selectedRackId.set('ALL');
  }
  onRangeeChange(val: string): void { this.selectedRangeeId.set(val); this.selectedRackId.set('ALL'); }
  onRackChange(val: string):   void { this.selectedRackId.set(val); }
  onServiceFilterChange(val: string): void { this.selectedServiceId.set(val); }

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

  // FIX : retourne les uPositions triées ASC pour l'affichage badges dans le tableau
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

  isAdmin(): boolean {
    const role = this.authService.getRole();
    console.log('Rôle utilisateur:', role); // Pour déboguer
    return role === 'ADMIN';
  }

   isRespo(): boolean {
    const role = this.authService.getRole();
    console.log('Rôle utilisateur:', role); // Pour déboguer
    return role === 'RESPONSABLE';
  }
}
