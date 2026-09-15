import {
  Component, inject, input, output, signal, computed, OnChanges, SimpleChanges
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UPositionService } from '../../services/UPosition.service';
import { Rack } from '../../models/rack.model';
import { UPositionDTO } from '../../models/UPosition.model';
import { AuthService } from '../../../auth/services/auth.service';
import { RouterLink } from '@angular/router';
import { PduService } from '../../../pdu/pdu.service';
import { RackEnergySummary } from '../../../pdu/pdu.model';
import { formatPower } from '../../../pdu/power-format';

export interface USlot {
  u:           number;
  etat:        'LIBRE' | 'OCCUPE' | 'RESERVE';
  couleur:     string | null;
  nomService:  string | null;
  nomServeur:  string | null;
  isBlockStart: boolean;
  isBlockMid:   boolean;
  isBlockEnd:   boolean;
  isSingle:     boolean;
  blockSize:    number;
  blockStart:   number;
  blockEnd:     number;
}

export interface ServiceSummary {
  nom:    string;
  couleur: string;
  uCount: number;
}

@Component({
  selector: 'app-rack-u-modal',
  standalone: true,
  imports: [CommonModule, FormsModule,RouterLink],   // ← FormsModule ajouté
  templateUrl: './U.component.html',
  styleUrls:  ['./U.component.scss'],
})
export class RackUModalComponent implements OnChanges {

  private uPosSvc = inject(UPositionService);
  private pduSvc = inject(PduService);

  rack    = input<Rack | null>(null);
  closed  = output<void>();

  loadingU   = signal(true);
  uPositions = signal<UPositionDTO[]>([]);
  loadingEnergy = signal(true);
  energy = signal<RackEnergySummary | null>(null);
  hoveredU   = signal<USlot | null>(null);
  hoveredLabel = signal<USlot | null>(null);

  // ── NOUVEAU : recherche par numéro U ──────────────────────────────────────
  searchU     = signal('');
  highlightedU = signal<number | null>(null);

  onSearchInput(val: string): void {
    this.searchU.set(val);
    const n = parseInt(val, 10);
    if (!isNaN(n)) {
      this.highlightedU.set(n);
      // Scroll vers le slot
      setTimeout(() => {
        const el = document.getElementById(`rum-u-slot-${n}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 50);
    } else {
      this.highlightedU.set(null);
    }
  }

  clearSearch(): void {
    this.searchU.set('');
    this.highlightedU.set(null);
  }
  // ─────────────────────────────────────────────────────────────────────────

  uSlots = computed<USlot[]>(() => {
    const rack      = this.rack();
    const positions = this.uPositions();
    if (!rack) return [];

    const total = rack.nombreU ?? 42;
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
      serverBlocks.set(id, arr.sort((a, b) => a - b))
    );

    const blockInfo = new Map<number, {
      isBlockStart: boolean; isBlockMid: boolean; isBlockEnd: boolean;
      isSingle: boolean; blockSize: number; blockStart: number; blockEnd: number;
    }>();
    serverBlocks.forEach(arr => {
      const size  = arr.length;
      const first = arr[0];
      const last  = arr[size - 1];
      arr.forEach((u, idx) => {
        blockInfo.set(u, {
          isBlockStart: idx === size - 1,
          isBlockMid:   idx > 0 && idx < size - 1,
          isBlockEnd:   idx === 0,
          isSingle:     size === 1,
          blockSize:    size,
          blockStart:   first,
          blockEnd:     last,
        });
      });
    });

    return Array.from({ length: total }, (_, i) => {
      const u   = total - i;
      const pos = posMap.get(u);
      const bi  = pos?.serveurId ? (blockInfo.get(u) ?? null) : null;

      if (!pos || pos.etat === 'LIBRE') {
        return {
          u, etat: 'LIBRE', couleur: null,
          nomService: null, nomServeur: null,
          isBlockStart: false, isBlockMid: false, isBlockEnd: false,
          isSingle: true, blockSize: 1, blockStart: u, blockEnd: u,
        } as USlot;
      }

      return {
        u,
        etat:         pos.etat,
        couleur:      pos.couleurService ?? null,
        nomService:   pos.nomService     ?? null,
        nomServeur:   pos.nomServeur     ?? null,
        isBlockStart: bi?.isBlockStart ?? true,
        isBlockMid:   bi?.isBlockMid   ?? false,
        isBlockEnd:   bi?.isBlockEnd   ?? true,
        isSingle:     bi?.isSingle     ?? true,
        blockSize:    bi?.blockSize    ?? 1,
        blockStart:   bi?.blockStart   ?? u,
        blockEnd:     bi?.blockEnd     ?? u,
      } as USlot;
    });
  });

  uStats = computed(() => {
    const slots   = this.uSlots();
    const total   = slots.length;
    const libre   = slots.filter(s => s.etat === 'LIBRE').length;
    const occupe  = slots.filter(s => s.etat === 'OCCUPE').length;
    const reserve = slots.filter(s => s.etat === 'RESERVE').length;
    return {
      total, libre, occupe, reserve,
      tauxLibre:   total > 0 ? Math.round(libre   / total * 100) : 0,
      tauxOccupe:  total > 0 ? Math.round(occupe  / total * 100) : 0,
      tauxReserve: total > 0 ? Math.round(reserve / total * 100) : 0,
    };
  });

  servicesInRack = computed<ServiceSummary[]>(() => {
    const map = new Map<string, ServiceSummary>();
    this.uPositions().forEach(p => {
      if (p.nomService && p.etat !== 'LIBRE') {
        const existing = map.get(p.nomService);
        if (existing) existing.uCount++;
        else map.set(p.nomService, {
          nom:    p.nomService,
          couleur: p.couleurService ?? '#64748b',
          uCount: 1,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.uCount - a.uCount);
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['rack']) {
      const rack = this.rack();
      this.clearSearch();   // ← reset la recherche à chaque nouveau rack
      if (rack?.id) {
        this.loadingU.set(true);
        this.uPositions.set([]);
        this.hoveredU.set(null);
        this.uPosSvc.getUByRack(rack.id).subscribe({
          next:  pos  => { this.uPositions.set(pos); this.loadingU.set(false); },
          error: ()   => this.loadingU.set(false),
        });
        this.loadingEnergy.set(true);
        this.energy.set(null);
        this.pduSvc.getRackEnergy(rack.id).subscribe({
          next: summary => { this.energy.set(summary); this.loadingEnergy.set(false); },
          error: () => this.loadingEnergy.set(false),
        });
      } else {
        this.uPositions.set([]);
        this.loadingU.set(false);
        this.energy.set(null);
        this.loadingEnergy.set(false);
      }
    }
  }

  close(): void { this.closed.emit(); }

  truncate(text: string | null, maxChars: number): string {
    if (!text) return '';
    return text.length > maxChars ? text.slice(0, maxChars) + '…' : text;
  }

  formatLabel(name: string | null): string {
    if (!name) return '';
    const words = name.split(' ');
    if (words.length <= 2) return name;
    const mid = Math.ceil(words.length / 2);
    return words.slice(0, mid).join(' ') + '\n' + words.slice(mid).join(' ');
  }

  formatPower(watts: number | null | undefined): string {
    return formatPower(watts);
  }

  energyBarWidth(percentage: number | null | undefined): number {
    return Math.max(0, Math.min(100, percentage ?? 0));
  }

  energyStatusLabel(status: string): string {
    switch (status) {
      case 'CRITIQUE': return 'Critique';
      case 'MAJEUR': return 'Majeur';
      case 'NORMAL': return 'Normal';
      case 'INSUFFICIENT_DATA': return 'Données insuffisantes';
      default: return 'À configurer';
    }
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
