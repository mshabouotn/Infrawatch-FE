import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PermissionService } from '../../PermissionService';
import { AuthService } from '../../../auth/services/auth.service';

import { ServeurService }    from '../../services/serveur.service';
import { ServiceService }    from '../../services/service.service';
import { UPositionService }  from '../../services/UPosition.service';
import { DatacenterService } from '../../services/datacenter.service';
import { SalleService }      from '../../services/salle.service';
import { RangeeService }     from '../../services/rangee.service';
import { RackService }       from '../../services/rack.service';

import { Service }       from '../../models/service.model';
import { UPositionDTO }  from '../../models/UPosition.model';
import { DataCenter }    from '../../models/datacenter.model';
import { Salle }         from '../../models/salle.model';
import { Rangee }        from '../../models/rangee.model';
import { Rack }          from '../../models/rack.model';
import { PduService } from '../../../pdu/pdu.service';
import { EvaluationChargeDTO, PDU } from '../../../pdu/pdu.model';
import { hasInvalidPduSelection, incompatibleSelectedIds, pduAvailability } from '../../../pdu/power-compatibility';

export interface ConsecSlot { start: number; end: number; label: string; }
export type UDisplayState  = 'libre' | 'occupe' | 'reserve' | 'selected';
export type InstallationType = 'INSTALLED' | 'RESERVED';

export interface RackSlot {
  u: number;
  state: UDisplayState;
  couleur: string | null;
  nomServeur: string | null;
  nomService: string | null;
  tooltip: string;
  isBlockStart: boolean;
  isBlockEnd: boolean;
  isMidLabel: boolean;
  blockSize: number;
}

interface ServeurFormState {
  id?: number; nomServeur?: string; fournisseur?: string; dimensionU?: number;
  dateInstallation?: string; datePowerOn?: string; datePowerOff?: string;
  alimentation?: 'AC' | 'DC'; typeAlimentation?: 'SIMPLE' | 'DOUBLE';
  consommationKW?: number | null; snFournisseur?: string; snAudit?: string;
  serviceId?: number; uPositions?: UPositionDTO[]; rackId?: number;
  dataCenterId?: number | null; nomDataCenter?: string;
  salleId?: number | null; nomSalle?: string;
  rangeeId?: number | null; nomRangee?: string; nomRack?: string;
  typeEquipement?: 'RESERVE'|'SERVEUR'|'SWITCH'|'PASSAGE_CABLE'|'FIREWALL'|'ROUTEUR'|'STOCKAGE'|'PDU_ALIMENTATION'|'BRASSAGE'|'FAN';
  pduIds?: number[];
}

@Component({
  selector: 'app-serveur-form',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './serveur-form.component.html',
  styleUrls: ['./serveur-form.component.scss'],
})
export class ServeurFormComponent implements OnInit {

  private readonly route      = inject(ActivatedRoute);
  private readonly router     = inject(Router);
  private readonly location   = inject(Location);
  private readonly serveurSvc = inject(ServeurService);
  private readonly serviceSvc = inject(ServiceService);
  private readonly uPosSvc    = inject(UPositionService);
  private readonly dcSvc      = inject(DatacenterService);
  private readonly salleSvc   = inject(SalleService);
  private readonly rangeeSvc  = inject(RangeeService);
  private readonly rackSvc    = inject(RackService);
  private readonly perm       = inject(PermissionService);
  private readonly authService = inject(AuthService);

  private readonly pduSvc = inject(PduService);

  pdusRack          = signal<PDU[]>([]);
  loadingPdus       = signal(false);
  selectedPduIds    = signal<number[]>([]);
  evaluationsByPdu  = signal<Record<number, EvaluationChargeDTO | null>>({});

  // ── Rôle courant / permissions ──────────────────────────────────────────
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

  /** Section PDU visible uniquement pour ADMIN et RESPONSABLE_ENVIRONNEMENT */
  canAccessPduSection = computed(() => {
    const role = this.getCurrentRole();
    return role === 'ADMIN' || role === 'RESPONSABLE_ENVIRONNEMENT';
  });

  /** RESPONSABLE_ENVIRONNEMENT : accès au formulaire, mais seule la section PDU est modifiable.
   *  Tous les autres champs sont en lecture seule, et il ne peut pas supprimer le serveur. */
  isPduOnlyMode = computed(() => this.getCurrentRole() === 'RESPONSABLE_ENVIRONNEMENT');

  showPduSection = computed(() =>
    this.canAccessPduSection() &&
    !!this.selectedRackId() && this.serveur().consommationKW != null && this.serveur().consommationKW! > 0
  );

  // ── Numérotation dynamique des PDU du rack : Ligne 1, Ligne 2, ... ───────
  private readonly ligneMap = computed(() => {
    const map = new Map<number, number>();
    const sorted = [...this.pdusRack()].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    sorted.forEach((p, index) => {
      if (p.id != null) map.set(p.id, index + 1);
    });
    return map;
  });

  getLigne(pduId: number): number | null {
    return this.ligneMap().get(pduId) ?? null;
  }

  pdusRackAvecLigne = computed(() =>
    [...this.pdusRack()]
      .sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
      .map((p, index) => ({ ...p, ligne: index + 1 }))
  );

  pdusAC = computed(() => this.pdusRackAvecLigne().filter(p => p.typeCourant === 'AC'));
  pdusDC = computed(() => this.pdusRackAvecLigne().filter(p => p.typeCourant === 'DC'));
  hasAC  = computed(() => this.pdusAC().length > 0);
  hasDC  = computed(() => this.pdusDC().length > 0);
  isMixedRack = computed(() => this.hasAC() && this.hasDC());

  doubleFeedIncomplete = computed(() => {
    if (this.serveur().typeAlimentation !== 'DOUBLE') return false;
    const type = this.serveur().alimentation;
    if (!type || this.selectedPduIds().length === 0) return false;
    const matching = this.pdusRack().filter(p => p.typeCourant === type);
    const selectedMatching = this.selectedPduIds().filter(id =>
      matching.some(p => p.id === id)
    );
    return matching.length >= 2 && selectedMatching.length < 2;
  });

  readonly alimentationOptions     = [{ value: 'AC', label: 'AC' }, { value: 'DC', label: 'DC' }];
  readonly typeAlimentationOptions = [{ value: 'SIMPLE', label: 'Simple' }, { value: 'DOUBLE', label: 'Double' }];
  readonly typeEquipementOptions   = [
    { value: 'SERVEUR',          label: 'Serveur' },
    { value: 'SWITCH',           label: 'Switch' },
    { value: 'FIREWALL',         label: 'Firewall' },
    { value: 'ROUTEUR',          label: 'Routeur' },
    { value: 'STOCKAGE',         label: 'Stockage' },
    { value: 'PDU_ALIMENTATION', label: 'PDU / Alimentation' },
    { value: 'BRASSAGE',         label: 'Brassage' },
    { value: 'PASSAGE_CABLE',    label: 'Passage câble' },
    { value: 'FAN',              label: 'Fan / Ventilation' },
    { value: 'RESERVE',          label: 'Réservé' },
  ];

  // ── Signals ───────────────────────────────────────────────────────────────
  loading          = signal(false);
  submitLoading    = signal(false);
  deleteLoading    = signal(false);
  loadingPositions = signal(false);
  showDeleteModal  = signal(false);
  isEditMode       = signal(false);
  serveurId        = signal<number | null>(null);
  serveur          = signal<ServeurFormState>({});
  installationType = signal<InstallationType>('INSTALLED');
  datacenters      = signal<DataCenter[]>([]);
  allSalles        = signal<Salle[]>([]);
  rangees          = signal<Rangee[]>([]);
  racks            = signal<Rack[]>([]);
  services         = signal<Service[]>([]);

  // ── Selections ────────────────────────────────────────────────────────────
  selectedDcId      = signal<number | null>(null);
  selectedSalleId   = signal<number | null>(null);
  selectedRangeeId  = signal<number | null>(null);
  selectedRackId    = signal<number | null>(null);
  selectedServiceId = signal<number | null>(null);
  selectedUStart    = signal<number | null>(null);

  rackUPositions      = signal<UPositionDTO[]>([]);
  rackUCount          = signal<number>(42);
  availableSlots      = signal<ConsecSlot[]>([]);
  showNotification    = signal(false);
  notificationMessage = signal('');
  notificationType    = signal<'success' | 'error'>('success');

  // ── Computed ──────────────────────────────────────────────────────────────
  filteredSalles = computed(() => {
    const base = this.allSalles().filter(s => s.typeSalle === 'SALLE_SERVEUR');
    const dcId = this.selectedDcId();
    return dcId ? base.filter(s => s.dataCenterId === dcId) : base;
  });

  filteredRangees = computed(() => {
    const salleId = this.selectedSalleId();
    return salleId ? this.rangees().filter(r => r.salleId === salleId) : this.rangees();
  });

  filteredRacks = computed(() => {
    const rangeeId = this.selectedRangeeId();
    return rangeeId ? this.racks().filter(r => r.rangeeId === rangeeId) : this.racks();
  });

  rackSlots = computed<RackSlot[]>(() => {
    const total           = this.rackUCount();
    const start           = this.selectedUStart();
    const dim             = this.serveur().dimensionU ?? 0;
    const positions       = this.rackUPositions();
    const isEditMode      = this.isEditMode();
    const currentServerId = this.serveurId();

    const posMap = new Map<number, UPositionDTO>();
    positions.forEach(p => posMap.set(p.numeroU, p));

    const serverBlocks = new Map<number, number[]>();
    positions.forEach(p => {
      if (p.serveurId && p.etat !== 'LIBRE') {
        const arr = serverBlocks.get(p.serveurId) ?? [];
        arr.push(p.numeroU);
        serverBlocks.set(p.serveurId, arr);
      }
    });
    serverBlocks.forEach((arr, id) =>
      serverBlocks.set(id, arr.sort((a, b) => b - a))
    );

    const uToBlockInfo = new Map<number, { start: boolean; end: boolean; mid: boolean; size: number }>();
    serverBlocks.forEach(arr => {
      const size   = arr.length;
      const midIdx = Math.floor((size - 1) / 2);
      arr.forEach((u, idx) => {
        uToBlockInfo.set(u, {
          start: idx === 0,
          end:   idx === size - 1,
          mid:   idx === midIdx,
          size,
        });
      });
    });

    const stateLabel: Record<UDisplayState, string> = {
      libre: 'Libre', occupe: 'Occupé', reserve: 'Réservé', selected: 'Sélectionné',
    };

    return Array.from({ length: total }, (_, i) => {
      const u          = total - i;
      const isSelected = start !== null && u >= start && u < start + dim;
      const pos        = posMap.get(u);

      const belongsToCurrentServer = isEditMode &&
                                     currentServerId &&
                                     pos?.serveurId === currentServerId;

      let state: UDisplayState;
      if (belongsToCurrentServer) {
        state = pos?.etat === 'RESERVE' ? 'reserve' : 'occupe';
      } else if (isSelected) {
        state = 'selected';
      } else if (!pos || pos.etat === 'LIBRE') {
        state = 'libre';
      } else if (pos.etat === 'RESERVE') {
        state = 'reserve';
      } else {
        state = 'occupe';
      }

      const isOccupied = state === 'occupe' || state === 'reserve';
      const couleur    = isOccupied ? (pos?.couleurService ?? null) : null;
      const nomServeur = pos?.nomServeur ?? null;
      const nomService = pos?.nomService ?? null;
      const blockInfo  = isOccupied && pos?.serveurId ? uToBlockInfo.get(u) : null;

      let tooltip = `${stateLabel[state]}`;
      if (nomService) tooltip += `\nService : ${nomService}`;
      if (nomServeur) tooltip += `\nServeur : ${nomServeur}`;
      if (belongsToCurrentServer) tooltip += `\n(En cours d'édition)`;

      return {
        u, state, couleur, nomServeur, nomService, tooltip,
        isBlockStart: blockInfo?.start ?? false,
        isBlockEnd:   blockInfo?.end   ?? false,
        isMidLabel:   blockInfo?.mid   ?? false,
        blockSize:    blockInfo?.size  ?? 1,
      };
    });
  });

  freeCount     = computed(() => this.rackSlots().filter(s => s.state === 'libre').length);
  occupiedCount = computed(() => this.rackSlots().filter(s => s.state === 'occupe').length);
  reservedCount = computed(() => this.rackSlots().filter(s => s.state === 'reserve').length);

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    this.isEditMode.set(!!idParam);
    if (idParam) this.serveurId.set(parseInt(idParam, 10));
    this.loadReferenceData();
  }

  // ── Data loading ──────────────────────────────────────────────────────────
  private loadReferenceData(): void {
    this.loading.set(true);
    const serveur$ = this.isEditMode() && this.serveurId() != null
      ? this.serveurSvc.findById(this.serveurId()!).pipe(tap(s => console.log('Serveur chargé:', s)))
      : of(null);

    forkJoin({
      datacenters: this.dcSvc.findAll(),
      salles:      this.salleSvc.findAll(),
      rangees:     this.rangeeSvc.findAll(),
      racks:       this.rackSvc.findAll(),
      services:    this.serviceSvc.findAll(),
      serveur:     serveur$
    }).subscribe({
      next: ({ datacenters, salles, rangees, racks, services, serveur }) => {
        this.datacenters.set(datacenters);
        this.allSalles.set(this.perm.filterSalles(salles));
        this.rangees.set(rangees);
        this.racks.set(racks);
        this.services.set(services);

        if (serveur) {
          this.serveur.set({ ...serveur });

          const isReserved = serveur.uPositions?.some(p => p.etat === 'RESERVE') ?? false;
          this.installationType.set(isReserved ? 'RESERVED' : 'INSTALLED');

          this.selectedDcId.set(serveur.dataCenterId ?? null);
          this.selectedSalleId.set(serveur.salleId   ?? null);

          if (serveur.salleId && !this.perm.isAdmin() && !this.isPduOnlyMode()) {
            const salle = this.allSalles().find(s => s.id === serveur.salleId);
            if (!salle || !this.perm.canManageSalle(salle)) {
              this.notify('Accès refusé : vous n\'êtes pas responsable de cette salle.', 'error');
              setTimeout(() => this.router.navigate(['/serveurs']), 2000);
              return;
            }
          }

          this.selectedRangeeId.set(serveur.rangeeId  ?? null);
          this.selectedRackId.set(serveur.rackId      ?? null);
          this.selectedServiceId.set(serveur.serviceId ?? null);

          if (serveur.rackId) {
            const rack = racks.find(r => r.id === serveur.rackId);
            if (rack) this.rackUCount.set(rack.nombreU ?? 42);
            this.loadRackPositions(serveur.rackId);
            this.loadPdusForRack(serveur.rackId);

            this.selectedPduIds.set(serveur.pduIds ?? []);
          }
          if (serveur.uPositions?.length)
            this.selectedUStart.set(Math.min(...serveur.uPositions.map(p => p.numeroU)));
        }
        this.loading.set(false);
      },
      error: err => {
        console.error(err);
        this.notify('Erreur lors du chargement des données', 'error');
        this.loading.set(false);
      }
    });
  }

  // ── onChange handlers ─────────────────────────────────────────────────────
  onDcChange(): void {
    this.selectedSalleId.set(null);
    this.selectedRangeeId.set(null);
    this.selectedRackId.set(null);
    this.resetPositions();
  }

  onSalleChange(): void {
    this.selectedRangeeId.set(null);
    this.selectedRackId.set(null);
    this.resetPositions();
  }

  onRangeeChange(): void {
    this.selectedRackId.set(null);
    this.resetPositions();
  }

  onRackChange(): void {
    this.resetPositions();
    this.resetPduSelection();
    const rackId = this.selectedRackId();
    if (rackId) {
      const rack = this.racks().find(r => r.id === rackId);
      this.rackUCount.set(rack?.nombreU ?? 42);
      this.updateField('rackId', rackId);
      this.loadRackPositions(rackId);
      this.loadPdusForRack(rackId);
    }
  }

  onDimensionUChange(val: string): void {
    const dim = val ? parseInt(val, 10) : undefined;
    this.updateField('dimensionU', dim);
    this.selectedUStart.set(null);
    if (this.selectedRackId() && dim && dim > 0) this.computeConsecSlots(dim);
    else this.availableSlots.set([]);
  }

  onServiceChange(): void {
    this.serveur.update(s => ({ ...s, serviceId: this.selectedServiceId() ?? undefined }));
  }

  onInstallationTypeChange(type: InstallationType): void {
    this.installationType.set(type);
  }

  // ── Private helpers ───────────────────────────────────────────────────────
  private resetPositions(): void {
    this.rackUPositions.set([]);
    this.availableSlots.set([]);
    this.selectedUStart.set(null);
  }

  private loadRackPositions(rackId: number): void {
    this.loadingPositions.set(true);
    this.uPosSvc.getUByRack(rackId).subscribe({
      next: positions => {
        this.rackUPositions.set(positions);
        const dim = this.serveur().dimensionU;
        if (dim && dim > 0) this.computeConsecSlots(dim);
        this.loadingPositions.set(false);
      },
      error: err => { console.error(err); this.loadingPositions.set(false); }
    });
  }

  private computeConsecSlots(dim: number): void {
    const total    = this.rackUCount();
    const occupied = new Set<number>(
      this.rackUPositions().filter(u => u.etat !== 'LIBRE').map(u => u.numeroU)
    );
    if (this.isEditMode())
      (this.serveur().uPositions ?? []).forEach(u => occupied.delete(u.numeroU));

    const slots: ConsecSlot[] = [];
    for (let s = 1; s <= total - dim + 1; s++) {
      let free = true;
      for (let k = 0; k < dim; k++) if (occupied.has(s + k)) { free = false; break; }
      if (free) {
        const end = s + dim - 1;
        slots.push({ start: s, end, label: dim > 1 ? `U${s} → U${end} (${dim}U)` : `U${s}` });
      }
    }
    this.availableSlots.set(slots);
  }

  // ── Public helpers ────────────────────────────────────────────────────────
  parseNullableNumber(val: string): number | null {
    return val === '' ? null : Number(val);
  }

  getSelectedService(): Service | null {
    const id = this.selectedServiceId();
    return id ? (this.services().find(s => s.id === id) ?? null) : null;
  }

  getServiceTextColor(couleur?: string | null): string {
    if (!couleur) return '#1a202c';
    const c = couleur.replace('#', '');
    const r = parseInt(c.substring(0, 2), 16);
    const g = parseInt(c.substring(2, 4), 16);
    const b = parseInt(c.substring(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 128 ? '#1a202c' : '#ffffff';
  }

  updateField<K extends keyof ServeurFormState>(field: K, value: ServeurFormState[K]): void {
    this.serveur.update(s => ({ ...s, [field]: value }));
    if (field === 'alimentation') {
      this.dropIncompatiblePdus();
      this.evaluateAllPdus();
    }
    if (field === 'typeAlimentation') {
      this.evaluateAllPdus();
    }
  }

  isFormValid(): boolean {
    const s = this.serveur();
    if (!s.nomServeur?.trim())        return false;
    if (!s.dimensionU || s.dimensionU < 1) return false;
    if (!this.selectedRackId())       return false;
    if (!this.selectedUStart())       return false;
    if (!this.selectedServiceId())    return false;
    if (hasInvalidPduSelection(
      this.selectedPduIds(),
      this.pdusRack(),
      s.alimentation,
      s.consommationKW,
      this.evaluationsByPdu(),
      s.typeAlimentation,
    )) return false;
    return true;
  }

  get currentRackName(): string {
    const rackId = this.selectedRackId();
    if (!rackId) return 'Rack';
    const rack = this.filteredRacks().find(r => r.id === rackId);
    return rack?.nomRack ?? `Rack #${rackId}`;
  }

  // ── Submit / Delete ───────────────────────────────────────────────────────
  onSubmit(): void {
    if (!this.isFormValid()) {
      if (hasInvalidPduSelection(
        this.selectedPduIds(),
        this.pdusRack(),
        this.serveur().alimentation,
        this.serveur().consommationKW,
        this.evaluationsByPdu(),
        this.serveur().typeAlimentation,
      )) {
        this.notify('Combinaison alimentation / équipement invalide', 'error');
      } else {
        this.notify('Veuillez remplir tous les champs obligatoires', 'error');
      }
      return;
    }
    let payload: any;
    try { payload = this.buildPayload(); }
    catch (e: any) { this.notify(e.message || 'Erreur payload', 'error'); return; }

    this.submitLoading.set(true);
    const id    = this.serveurId();
    const save$ = id ? this.serveurSvc.update(id, payload) : this.serveurSvc.create(payload);

    save$.subscribe({
      next: () => {
        this.submitLoading.set(false);
        if (id) {
          this.notify('Serveur mis à jour', 'success');
          // ✅ retourne à la page d'où l'utilisateur venait (ex: vue rack U)
          setTimeout(() => this.goBack(), 1500);
        } else {
          this.notify('Serveur créé avec succès', 'success');
          this.resetFormKeepLocation();
        }
      },
      error: err => {
        this.submitLoading.set(false);
        let msg = 'Erreur lors de la sauvegarde';
        if      (err.status === 400) msg = `Données invalides : ${err.error?.message ?? err.error}`;
        else if (err.status === 409) msg = 'Des positions U sont déjà occupées';
        else if (err.status === 500) msg = 'Erreur serveur interne';
        else if (err.status === 0)   msg = 'Impossible de joindre le serveur';
        this.notify(msg, 'error');
      }
    });
  }

  private buildPayload(): any {
    const start  = this.selectedUStart();
    const rackId = this.selectedRackId();
    const dim    = this.serveur().dimensionU ?? 1;
    if (!start || !rackId) throw new Error('Position U ou Rack manquant');

    const existingPositions = this.serveur().uPositions ?? [];
    const uPositions = Array.from({ length: dim }, (_, i) => {
      const numeroU  = start + i;
      const existing = existingPositions.find(p => p.numeroU === numeroU);
      return {
        ...(existing?.id ? { id: existing.id } : {}),
        numeroU,
        etat:      this.installationType() === 'RESERVED' ? 'RESERVE' : 'OCCUPE',
        rackId,
        serveurId: this.serveurId() ?? null
      };
    });

    const s = this.serveur();
    const payload: any = {
      nomServeur:       s.nomServeur,
      fournisseur:      s.fournisseur      || null,
      dimensionU:       dim,
      dateInstallation: s.dateInstallation || null,
      datePowerOn:      s.datePowerOn      || null,
      datePowerOff:     s.datePowerOff     || null,
      alimentation:     s.alimentation     || 'AC',
      typeEquipement:   s.typeEquipement   || 'SERVEUR',
      typeAlimentation: s.typeAlimentation || 'SIMPLE',
      consommationKW:   s.consommationKW   ?? null,
      snFournisseur:    s.snFournisseur     || null,
      snAudit:          s.snAudit          || null,
      serviceId:        this.selectedServiceId() ?? null,
      uPositions,
      pduIds:           this.selectedPduIds(),
    };
    return Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined));
  }

  confirmDelete(): void { this.showDeleteModal.set(true); }
  cancelDelete(): void  { this.showDeleteModal.set(false); }

  confirmDeleteAction(): void {
    const id = this.serveurId();
    if (!id) return;
    this.deleteLoading.set(true);
    this.serveurSvc.delete(id).subscribe({
      next: () => {
        this.deleteLoading.set(false);
        this.notify('Serveur supprimé', 'success');
        setTimeout(() => this.router.navigate(['/serveurs']), 1500);
      },
      error: () => {
        this.deleteLoading.set(false);
        this.notify('Erreur lors de la suppression', 'error');
      }
    });
  }

  /**
   * Retour à la page précédente (ex: vue rack U, liste des serveurs, etc.)
   * Fallback vers /serveurs si aucun historique exploitable (arrivée directe par URL).
   */
  private goBack(): void {
    if (window.history.length > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/serveurs']);
    }
  }

  cancel(): void           { this.goBack(); }
  hideNotification(): void { this.showNotification.set(false); }

  private notify(msg: string, type: 'success' | 'error'): void {
    this.notificationMessage.set(msg);
    this.notificationType.set(type);
    this.showNotification.set(true);
    setTimeout(() => this.showNotification.set(false), 4000);
  }

  private resetFormKeepLocation(): void {
    const dcId     = this.selectedDcId();
    const salleId  = this.selectedSalleId();
    const rangeeId = this.selectedRangeeId();
    const rackId   = this.selectedRackId();
    const rackU    = this.rackUCount();

    this.serveur.set({});
    this.installationType.set('INSTALLED');
    this.selectedServiceId.set(null);
    this.selectedUStart.set(null);
    this.availableSlots.set([]);
    this.selectedPduIds.set([]);
    this.evaluationsByPdu.set({});

    this.selectedDcId.set(dcId);
    this.selectedSalleId.set(salleId);
    this.selectedRangeeId.set(rangeeId);
    this.selectedRackId.set(rackId);
    this.rackUCount.set(rackU);

    if (rackId) {
      this.loadRackPositions(rackId);
      this.loadPdusForRack(rackId);
    }
  }

  private loadPdusForRack(rackId: number): void {
    this.loadingPdus.set(true);
    this.pduSvc.findByRack(rackId).subscribe({
      next: pdus => {
        this.pdusRack.set(pdus);
        this.loadingPdus.set(false);
        this.dropIncompatiblePdus();
        this.evaluateAllPdus();
      },
      error: err => {
        console.error(err);
        this.loadingPdus.set(false);
        this.pdusRack.set([]);
      }
    });
  }

  private resetPduSelection(): void {
    this.pdusRack.set([]);
    this.selectedPduIds.set([]);
    this.evaluationsByPdu.set({});
  }

  togglePdu(pduId: number, checked: boolean): void {
    if (checked && this.isPduDisabled(pduId)) return;
    const current = this.selectedPduIds();
    const next = checked ? [...current, pduId] : current.filter(id => id !== pduId);
    this.selectedPduIds.set(next);
    this.serveur.update(s => ({ ...s, pduIds: next }));
  }

  isPduDisabled(pduId: number): boolean {
    return this.getPduAvailability(pduId).disabled;
  }

  getPduAvailability(pduId: number) {
    const pdu = this.pdusRack().find(p => p.id === pduId);
    if (!pdu) return { disabled: true, reason: 'Indisponible' };
    return pduAvailability({
      pdu,
      equipmentType: this.serveur().alimentation,
      requestedW: this.serveur().consommationKW,
      evaluation: this.evaluationsByPdu()[pduId],
    });
  }

  private dropIncompatiblePdus(): void {
    const next = this.selectedPduIds().filter(id =>
      !incompatibleSelectedIds(this.selectedPduIds(), this.pdusRack(), this.serveur().alimentation).includes(id)
    );
    if (next.length !== this.selectedPduIds().length) {
      this.selectedPduIds.set(next);
      this.serveur.update(s => ({ ...s, pduIds: next }));
    }
  }

  private evaluateAllPdus(): void {
    this.pdusRack().forEach(p => {
      if (p.id != null) this.evaluatePdu(p.id);
    });
  }

  isPduSelected(pduId: number): boolean {
    return this.selectedPduIds().includes(pduId);
  }

  private evaluatePdu(pduId: number): void {
    this.pduSvc.evaluerChargeAvecNouveauServeur(
      pduId,
      this.serveur().consommationKW ?? undefined,
      this.serveurId(),
    ).subscribe({
      next: ev => this.evaluationsByPdu.update(map => ({ ...map, [pduId]: ev })),
      error: () => this.evaluationsByPdu.update(map => ({ ...map, [pduId]: null }))
    });
  }

  onConsommationChange(val: string): void {
    this.updateField('consommationKW', this.parseNullableNumber(val));
    this.evaluateAllPdus();
  }

  // ── Helpers puissance PDU (détail affiché sur chaque carte) ─────────────
  getPuissanceDemandee(): number {
    return this.serveur().consommationKW ?? 0;
  }

  getPuissanceExistante(pduId: number): number {
    const ev = this.evaluationsByPdu()[pduId];
    return ev?.puissanceServeursExistants ?? 0;
  }

  getPuissanceRestante(pduId: number): number {
    const ev = this.evaluationsByPdu()[pduId];
    if (!ev) return 0;
    return (ev.puissancePdu ?? 0) - (ev.puissanceTotale ?? 0);
  }
}
