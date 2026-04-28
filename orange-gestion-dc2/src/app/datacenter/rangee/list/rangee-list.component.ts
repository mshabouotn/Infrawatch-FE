import { Component, OnInit, OnDestroy, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { forkJoin, catchError, of, Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';

import { RangeeService }     from '../../services/rangee.service';
import { DatacenterService } from '../../services/datacenter.service';
import { SalleService }      from '../../services/salle.service';

import { Rangee }     from '../../models/rangee.model';
import { DataCenter } from '../../models/datacenter.model';
import { Salle }      from '../../models/salle.model';
import { GetDcNomPipe, GetSalleNomPipe } from './Resolve nom.pipe';
import { ExportExcelComponent } from '../../export-excel.component';
import { AuthService } from '../../../auth/services/auth.service';
import { PermissionService } from '../../PermissionService';

@Component({
  selector: 'app-rangee-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, GetDcNomPipe, GetSalleNomPipe, ExportExcelComponent],
  templateUrl: './rangee-list.component.html',
  styleUrls: ['./rangee-list.component.scss']
})
export class RangeeListComponent implements OnInit, OnDestroy {

  private rangeeService = inject(RangeeService);
  private dcService     = inject(DatacenterService);
  private salleService  = inject(SalleService);
  private router        = inject(Router);
  private authService = inject(AuthService);
  private perm = inject(PermissionService);

  private routerSub?: Subscription;

  rangees     = signal<Rangee[]>([]);
  datacenters = signal<DataCenter[]>([]);
  salles      = signal<Salle[]>([]);

  isLoading    = signal(true);
  errorMessage = signal('');

  selectedDcId    = signal<string>('ALL');
  selectedSalleId = signal<string>('ALL');
  searchTerm      = signal('');

  sortColumn    = signal<keyof Rangee | ''>('');
  sortDirection = signal<'asc' | 'desc'>('asc');

  // Pagination avec taille variable (comme dans RackListComponent)
  currentPage     = signal(1);
  pageSize        = signal(10);  // Changé de 8 à 10 pour cohérence
  pageSizeOptions = [5, 10, 25, 50, 100];

  expandedRangeeId = signal<number | null>(null);

  filteredSalles = computed<Salle[]>(() => {
    const dcId = this.selectedDcId();
    return this.salles().filter(s => {
      const matchDc      = dcId === 'ALL' || String(s.dataCenterId) === dcId;
      const isServerRoom = s.typeSalle === 'SALLE_SERVEUR';
      return matchDc && isServerRoom;
    });
  });

  // Méthode de tri par défaut : Data Center → Salle → Nom de rangée
  // Méthode de tri par défaut : Data Center → Salle → Nombre de racks (décroissant) → Nom de rangée
private defaultSortRangees(rangees: Rangee[]): Rangee[] {
  return [...rangees].sort((a, b) => {
    // 1. Trier par Data Center
    const nomDcA = this.getDataCenterNom(a);
    const nomDcB = this.getDataCenterNom(b);
    const dcCompare = nomDcA.localeCompare(nomDcB, 'fr', { sensitivity: 'base' });
    if (dcCompare !== 0) return dcCompare;

    // 2. Trier par Salle (à l'intérieur du même DC)
    const nomSalleA = this.getSalleNom(a);
    const nomSalleB = this.getSalleNom(b);
    const salleCompare = nomSalleA.localeCompare(nomSalleB, 'fr', { sensitivity: 'base' });
    if (salleCompare !== 0) return salleCompare;


    // 3. Trier par Nom de la rangée (alphabétique)
    const nomA = a.nom || '';
    const nomB = b.nom || '';
    return nomA.localeCompare(nomB, 'fr', { sensitivity: 'base' });


    // 4. Trier par Nombre de racks (décroissant - le plus grand en premier)
    const nbRacksA = a.nombreRack ?? a.racks?.length ?? 0;
    const nbRacksB = b.nombreRack ?? b.racks?.length ?? 0;
    if (nbRacksA !== nbRacksB) {
      return nbRacksB - nbRacksA; // Décroissant : plus grand d'abord
    }
  });
}
  // Helper pour obtenir le nom du Data Center d'une rangée
  private getDataCenterNom(rangee: Rangee): string {
    if (rangee.nomDataCenter) return rangee.nomDataCenter;
    const dc = this.datacenters().find(d => d.id === rangee.dataCenterId);
    return dc?.nomDC || '';
  }

  // Helper pour obtenir le nom de la Salle d'une rangée
  private getSalleNom(rangee: Rangee): string {
    if (rangee.nomSalle) return rangee.nomSalle;
    const salle = this.salles().find(s => s.id === rangee.salleId);
    return salle?.nomSalle || '';
  }

  filteredRangees = computed<Rangee[]>(() => {
    let result = [...this.rangees()];

    const serverSalleIds = this.salles()
      .filter(s => s.typeSalle === 'SALLE_SERVEUR' && s.id !== undefined)
      .map(s => s.id as number);

    result = result.filter(r => r.salleId !== undefined && serverSalleIds.includes(r.salleId));

    const dcId    = this.selectedDcId();
    const salleId = this.selectedSalleId();
    const term    = this.searchTerm().trim().toLowerCase();
    const col     = this.sortColumn();
    const dir     = this.sortDirection();

    if (dcId    !== 'ALL') result = result.filter(r => String(r.dataCenterId) === dcId);
    if (salleId !== 'ALL') result = result.filter(r => String(r.salleId)      === salleId);

    if (term) {
      result = result.filter(r =>
        r.nom?.toLowerCase().includes(term)
      );
    }

    // Appliquer le tri par défaut si aucun tri utilisateur n'est actif
    if (!col) {
      result = this.defaultSortRangees(result);
    } else if (col) {
      result.sort((a, b) => {
        let valA: any;
        let valB: any;
        switch (col) {
          case 'nom':           valA = a.nom || '';           valB = b.nom || '';           break;
          case 'nombreRack':    valA = a.nombreRack || 0;     valB = b.nombreRack || 0;     break;
          case 'nomDataCenter': valA = this.getDataCenterNom(a); valB = this.getDataCenterNom(b); break;
          case 'nomSalle':      valA = this.getSalleNom(a);    valB = this.getSalleNom(b);    break;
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

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredRangees().length / this.pageSize()))
  );

  safePage = computed(() =>
    Math.min(this.currentPage(), this.totalPages())
  );

  pagedRangees = computed<Rangee[]>(() => {
    const start = (this.safePage() - 1) * this.pageSize();
    return this.filteredRangees().slice(start, start + this.pageSize());
  });

  // Génération des pages avec ellipses
  pages = computed(() => {
    const total   = this.totalPages();
    const current = this.safePage();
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

  hasActiveFilter = computed(() =>
    this.selectedDcId()    !== 'ALL' ||
    this.selectedSalleId() !== 'ALL' ||
    this.searchTerm().trim() !== ''
  );

  selectedDcNom = computed(() => {
    const id = this.selectedDcId();
    if (id === 'ALL') return '';
    return this.datacenters().find(dc => String(dc.id) === id)?.nomDC ?? `DC #${id}`;
  });

  selectedSalleNom = computed(() => {
    const id = this.selectedSalleId();
    if (id === 'ALL') return '';
    return this.salles().find(s => String(s.id) === id)?.nomSalle ?? `Salle #${id}`;
  });

  // Méthode pour changer la taille de la page
  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  ngOnInit(): void {
    this.loadAll();

    this.routerSub = this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      filter(e => e.urlAfterRedirects === '/rangee' || e.urlAfterRedirects === '/rangee/')
    ).subscribe(() => {
      this.loadAll();
    });
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
  }

  loadAll(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      rangees:     this.rangeeService.findAll().pipe(
        catchError(err => { console.error('rangees:', err); return of([] as Rangee[]); })
      ),
      datacenters: this.dcService.findAll().pipe(
        catchError(err => { console.error('dc:', err); return of([] as DataCenter[]); })
      ),
      salles:      this.salleService.findAll().pipe(
        catchError(err => { console.error('salles:', err); return of([] as Salle[]); })
      ),
    }).subscribe({
      next: ({ rangees, datacenters, salles }) => {
        this.rangees.set(rangees);
        this.datacenters.set(datacenters);
        this.salles.set(salles);
        this.isLoading.set(false);
      },
      error: err => {
        this.errorMessage.set('Impossible de charger les données. Vérifiez la connexion.');
        this.isLoading.set(false);
        console.error(err);
      }
    });
  }

  onDcChange(dcId: string): void {
    this.selectedDcId.set(dcId);
    this.selectedSalleId.set('ALL');
    this.currentPage.set(1);
  }

  onSalleChange(salleId: string): void {
    this.selectedSalleId.set(salleId);
    this.currentPage.set(1);
  }

  onSearch(): void {
    this.currentPage.set(1);
  }

  resetFilters(): void {
    this.selectedDcId.set('ALL');
    this.selectedSalleId.set('ALL');
    this.searchTerm.set('');
    this.currentPage.set(1);
  }

  sortBy(column: keyof Rangee): void {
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

  getSortIcon(column: keyof Rangee): string {
    if (this.sortColumn() !== column) return '⇅';
    return this.sortDirection() === 'asc' ? '▲' : '▼';
  }

  goToPage(page: number | '...'): void {
    if (page === '...') return;
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  toggleRacks(rangee: Rangee): void {
    this.expandedRangeeId.set(
      this.expandedRangeeId() === rangee.id ? null : (rangee.id ?? null)
    );
  }

  isExpanded(rangee: Rangee): boolean {
    return this.expandedRangeeId() === rangee.id;
  }

  deleteRangee(id: number): void {
    if (!confirm('Voulez-vous vraiment supprimer cette rangée ?')) return;
    this.rangeeService.delete(id).subscribe({
      next: () => this.rangees.update(list => list.filter(r => r.id !== id)),
      error: err => { alert('Erreur lors de la suppression.'); console.error(err); }
    });
  }

  getRackCount(rangee: Rangee): number {
    return rangee.nombreRack ?? rangee.racks?.length ?? 0;
  }

  isAdmin  = () => this.perm.isAdmin();
  isRespo  = () => this.perm.isRespo();

  canManageRangee(rangee: Rangee): boolean {
    return this.perm.canManageInSalle(rangee.salleId, this.salles());
  }
}
