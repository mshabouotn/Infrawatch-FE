import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommonModule, DatePipe } from '@angular/common';
import { forkJoin, Subscription } from 'rxjs';
import { SalleService } from '../services/salle.service';
import { RangeeService } from '../services/rangee.service';
import { RackService } from '../services/rack.service';
import { ETAT_RACK_OPTIONS, EtatRack, Rack } from '../models/rack.model';
import { Salle } from '../models/salle.model';
import { Rangee } from '../models/rangee.model';
import { SalleStatsDTO } from '../../dashboard/models/dashboard.model';
import { DashboardSseService } from '../../dashboard/service/dashboard-sse.service';

import { RackUModalComponent} from './U/U.component';
import { AuthService } from '../../auth/services/auth.service';
import { PduService } from '../../pdu/pdu.service';
import { ScopeEnergy } from '../../pdu/pdu.model';
import { formatPowerRatio, powerUsagePercent } from '../../pdu/power-format';

@Component({
  selector: 'app-salle-view',
  standalone: true,
  imports: [CommonModule, DatePipe,RackUModalComponent, RouterLink],
  templateUrl: './salle-view.component.html',
  styleUrls: ['./salle-view.component.scss']
})
export class SalleViewComponent implements OnInit, OnDestroy {

  private route         = inject(ActivatedRoute);
  private router        = inject(Router);
  private salleService  = inject(SalleService);
  private rangeeService = inject(RangeeService);
  private rackService   = inject(RackService);
  private sseService    = inject(DashboardSseService);
  private pduService    = inject(PduService);

  readonly etatOptions = ETAT_RACK_OPTIONS;

  salle            = signal<Salle | null>(null);
  rangees          = signal<Rangee[]>([]);
  loading          = signal(true);
  error            = signal<string | null>(null);
  selectedRack     = signal<Rack | null>(null);
  expandedRangeeId = signal<number | null>(null);
  hoveredRackId    = signal<number | null>(null);
  salleStats       = signal<SalleStatsDTO | null>(null);
  powerEnergy      = signal<ScopeEnergy | null>(null);
  uModalRack = signal<Rack | null>(null);

  /** Rangée dont on affiche les stats dans le modal */
  statsModalRangee = signal<Rangee | null>(null);

  /** Tableau pour *ngFor des particules décoratives du modal */
  readonly modalParticles = Array(12).fill(0);

  private salleId!: number;
  private subs = new Subscription();

  // Axe Y basé sur le max de nombreRack parmi toutes les rangées
  maxRackCount = computed(() =>
    Math.max(0, ...this.rangees().map(r => r.nombreRack ?? r.racks?.length ?? 0))
  );

  sortedRangees = computed(() =>
    [...this.rangees()].sort((a, b) => (a.nom ?? '').localeCompare(b.nom ?? ''))
  );

  yAxisNumbers = computed<number[]>(() => {
    const max = this.maxRackCount();
    return Array.from({ length: max }, (_, i) => max - i);
  });

  rackStats = computed(() => {
    const all     = this.rangees().flatMap(r => r.racks ?? []);
    const total   = all.length;
    const libre   = all.filter(r => r.etat === 'LIBRE').length;
    const occupe  = all.filter(r => r.etat === 'OCCUPE').length;
    const reserve = all.filter(r => r.etat === 'RESERVE').length;
    return {
      total, libre, occupe, reserve,
      tauxOccupe:  total > 0 ? Math.round((occupe  / total) * 100) : 0,
      tauxLibre:   total > 0 ? Math.round((libre   / total) * 100) : 0,
      tauxReserve: total > 0 ? Math.round((reserve / total) * 100) : 0,
    };
  });

  uStats = computed(() => {
    const s = this.salleStats();
    if (!s) return { total: 0, occupe: 0, reserve: 0, libre: 0, tauxOccupe: 0, tauxLibre: 0, tauxReserve: 0 };
    return {
      total:       s.utotal,
      occupe:      s.uoccupes,
      reserve:     s.ureserves,
      libre:       s.ulibres,
      tauxOccupe:  s.tauxUOccupes,
      tauxLibre:   s.tauxULibres,
      tauxReserve: s.tauxUReserves,
    };
  });

  powerLabel = computed(() => {
    const energy = this.powerEnergy();
    if (!energy) return '— / —';
    return formatPowerRatio(energy.usedW, energy.availableW);
  });

  powerPercent = computed(() => {
    const energy = this.powerEnergy();
    if (!energy) return null;
    return powerUsagePercent(energy.usedW, energy.availableW);
  });

  powerPartial = computed(() => this.powerEnergy()?.qualiteDonnees === 'INSUFFICIENT');

  goToDashboard(): void { this.router.navigate(['/dashboard']); }

  goToSalleDashboard(): void {
    const dcId = this.salle()?.dataCenterId;
    if (dcId) this.router.navigate(['/datacenter', dcId, 'salles']);
    else      this.router.navigate(['/dashboard']);
  }

  ngOnInit(): void {
    this.salleId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.salleId) {
      this.error.set('ID salle manquant');
      this.loading.set(false);
      return;
    }
    this.salleService.findById(this.salleId).subscribe({
      next: salle => { this.salle.set(salle); this.loadRangees(this.salleId); this.loadPowerEnergy(this.salleId); },
      error: () => { this.error.set('Salle introuvable'); this.loading.set(false); }
    });
    this.sseService.connect();
    this.subs.add(this.sseService.dashboard$.subscribe(data => {
      if (!data) return;
      const found = data.datacenters
        .flatMap(dc => dc.sallesServeurs ?? [])
        .find(s => s.id === this.salleId) ?? null;
      this.salleStats.set(found);
    }));
  }

  ngOnDestroy(): void { this.subs.unsubscribe(); }

  private loadPowerEnergy(salleId: number): void {
    this.pduService.getSalleEnergy(salleId).subscribe({
      next: energy => this.powerEnergy.set(energy),
      error: () => this.powerEnergy.set(null),
    });
  }

  private loadRangees(salleId: number): void {
    this.rangeeService.findBySalle(salleId).subscribe({
      next: rangees => {
        if (!rangees.length) { this.rangees.set([]); this.loading.set(false); return; }
        forkJoin(rangees.map(r => this.rackService.findByRangee(r.id!))).subscribe({
          next: rackArrays => {
            this.rangees.set(rangees.map((r, i) => ({ ...r, racks: rackArrays[i] })));
            this.loading.set(false);
          },
          error: () => { this.error.set('Erreur chargement racks'); this.loading.set(false); }
        });
      },
      error: () => { this.error.set('Erreur chargement rangées'); this.loading.set(false); }
    });
  }

  // ── Modal stats rangée ────────────────────────────────────
  openRangeeStats(rangee: Rangee, event: MouseEvent): void {
    event.stopPropagation();
    this.statsModalRangee.set(rangee);
  }

  closeRangeeStats(): void {
    this.statsModalRangee.set(null);
  }

  toggleRangee(id: number): void {
    this.expandedRangeeId.update(cur => cur === id ? null : id);
  }

  selectRack(rack: Rack, event: MouseEvent): void {
    event.stopPropagation();
     this.uModalRack.set(rack);
    //this.selectedRack.update(r => r?.id === rack.id ? null : rack);
  }

  closePanel(): void { this.selectedRack.set(null); }
  onRackMouseEnter(rackId: number): void { this.hoveredRackId.set(rackId); }
  onRackMouseLeave(): void               { this.hoveredRackId.set(null);   }

  // ── Stats par rangée ──────────────────────────────────────
  getRangeeRackStats(rangee: Rangee) {
    const racks   = rangee.racks ?? [];

    const occupe  = racks.filter(r => r.etat === 'OCCUPE').length;
    const reserve = racks.filter(r => r.etat === 'RESERVE').length;
    const libre   = racks.filter(r => r.etat === 'LIBRE').length;
     const total   = occupe+reserve+libre;
    return {
      total, occupe, reserve, libre,
      tauxOccupe:  total > 0 ? Math.round((occupe  / total) * 100) : 0,
      tauxLibre:   total > 0 ? Math.round((libre   / total) * 100) : 0,
      tauxReserve: total > 0 ? Math.round((reserve / total) * 100) : 0,
    };
  }



  getRangeeUStats(rangee: Rangee) {
  const s = this.salleStats();
  const rangeeStats = s?.rangees?.find(r => r.id === rangee.id);

  if (rangeeStats) {
    return {
      total:       rangeeStats.utotal,
      occupe:      rangeeStats.uoccupes,
      reserve:     rangeeStats.ureserves,
      libre:       rangeeStats.ulibres,
      tauxOccupe:  rangeeStats.tauxUOccupes,
      tauxLibre:   rangeeStats.tauxULibres,
      tauxReserve: rangeeStats.tauxUReserves,
    };
  }

  return { total: 0, occupe: 0, reserve: 0, libre: 0, tauxOccupe: 0, tauxLibre: 0, tauxReserve: 0 };
}

  // ── Slots par rangée ─────────────────────────────────────
  // ── Slots par rangée ─────────────────────────────────────

slotsForRangee(rangee: Rangee): (Rack | null | 'OUT')[] {

  // On récupère le nombre maximum de racks parmi toutes les rangées
  // Ça sert à avoir toutes les rangées de la même longueur (pour l'affichage en grille)
  // Ex : rangée A = 5 racks, rangée B = 3 racks → max = 5
  const max = this.maxRackCount();

  // On récupère la capacité de CETTE rangée (combien de slots elle peut contenir)
  // On prend nombreRack en priorité, sinon on compte les racks existants
  const capacity = rangee.nombreRack ?? (rangee.racks?.length ?? 0);

  // On crée un tableau de taille "max" entièrement rempli de 'OUT'
  // 'OUT' = cette case est hors de la rangée (ne fait pas partie de sa capacité)
  // Ex : max=5, capacity=3 → ['OUT', 'OUT', 'OUT', 'OUT', 'OUT']
  const slots: (Rack | null | 'OUT')[] = new Array(max).fill('OUT');

  // On marque les slots qui EXISTENT dans cette rangée (même s'ils sont vides)
  // On part de la droite du tableau (pos=1 → index max-1, pos=2 → index max-2…)
  // POURQUOI À L'ENVERS ? Pour afficher les racks de droite à gauche (position 1 = à droite)
  // null = le slot existe mais aucun rack n'est installé dedans
  // Ex : max=5, capacity=3 → ['OUT', 'OUT', null, null, null]
  for (let pos = 1; pos <= capacity; pos++) {
    slots[max - pos] = null;
  }

  // On place chaque rack réel dans son slot correspondant
  for (const rack of (rangee.racks ?? [])) {

    const pos = rack.numeroRack; // La position du rack dans la rangée (ex: 1, 2, 3…)

    // On vérifie que la position est valide (existe et est dans les bornes)
    if (pos != null && pos >= 1 && pos <= capacity) {

      // On place le rack à l'index correspondant (toujours inversé)
      // Ex : pos=1 → slots[max-1] (dernier index = côté droit)
      //      pos=2 → slots[max-2]
      slots[max - pos] = rack;
    }
  }

  // On retourne le tableau final avec 3 types de valeurs possibles :
  // 'OUT' → hors rangée (case grisée/invisible dans l'affichage)
  // null  → slot vide (emplacement libre dans la rangée)
  // Rack  → rack installé avec toutes ses données
  return slots;
}

  getRackBg(rack: Rack): string {
    if (this.hoveredRackId() === rack.id) return this.getEtatBg(rack.etat);
    return rack.couleurService ?? '#475569';
  }

  getRackTextColor(rack: Rack): string {
    return this.luminanceText(this.getRackBg(rack));
  }

  getEtatBg(etat?: EtatRack): string {
    switch (etat) {
      case 'LIBRE':   return '#009b4b';
      case 'OCCUPE':  return '#d10000';
      case 'RESERVE': return '#ff810b';
      default:        return '#f1f5f9';
    }
  }

  getEtatBorderColor(etat?: EtatRack): string {
    switch (etat) {
      case 'LIBRE':   return '#10b981';
      case 'OCCUPE':  return '#f63b3b';
      case 'RESERVE': return '#f59e0b';
      default:        return '#cbd5e1';
    }
  }

  getEtatTextColor(etat?: EtatRack): string {
    switch (etat) {
      case 'LIBRE':   return '#05ffb8';
      case 'OCCUPE':  return '#e30303';
      case 'RESERVE': return '#d15209';
      default:        return '#374151';
    }
  }

  luminanceText(bg: string): string {
    const hex = (bg ?? '').replace('#', '');
    if (hex.length !== 6) return '#ffffff';
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55 ? '#111827' : '#ffffff';
  }

  getEtatLabel(etat?: EtatRack): string {
    return ETAT_RACK_OPTIONS.find(o => o.value === etat)?.label ?? etat ?? '—';
  }

  trackByRangee(_: number, r: Rangee) { return r.id; }
  trackByRack(_: number, rack: Rack)  { return rack.id; }



  openUModal(rack: Rack, event: MouseEvent): void {
  event.stopPropagation();
  this.uModalRack.set(rack);
}

closeUModal(): void {
  this.uModalRack.set(null);
}
private authService = inject(AuthService);
 isRespo(): boolean {
    const role = this.authService.getRole();
    console.log('Rôle utilisateur:', role); // Pour déboguer
    return role === 'RESPONSABLE';
  }

   isAdmin(): boolean {
    const role = this.authService.getRole();
    console.log('Rôle utilisateur:', role); // Pour déboguer
    return role === 'ADMIN';
  }
}
