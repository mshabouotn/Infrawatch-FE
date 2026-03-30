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

@Component({
  selector: 'app-rangee-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, GetDcNomPipe, GetSalleNomPipe,ExportExcelComponent],
  templateUrl: './rangee-list.component.html',
  styleUrls: ['./rangee-list.component.scss']
})
export class RangeeListComponent implements OnInit, OnDestroy {

  private rangeeService = inject(RangeeService);
  private dcService     = inject(DatacenterService);
  private salleService  = inject(SalleService);
  private router        = inject(Router);
   private authService = inject(AuthService);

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

  currentPage      = signal(1);
  readonly pageSize = 8;

  expandedRangeeId = signal<number | null>(null);

  filteredSalles = computed<Salle[]>(() => {
    const dcId = this.selectedDcId();
    return this.salles().filter(s => {
      const matchDc      = dcId === 'ALL' || String(s.dataCenterId) === dcId;
      const isServerRoom = s.typeSalle === 'SALLE_SERVEUR';
      return matchDc && isServerRoom;
    });
  });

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
        r.nom?.toLowerCase().includes(term)           ||
        r.nomSalle?.toLowerCase().includes(term)      ||
        r.nomDataCenter?.toLowerCase().includes(term) ||
        r.id?.toString().includes(term)
      );
    }

    if (col) {
      result.sort((a, b) => {
        const valA = a[col as keyof Rangee];
        const valB = b[col as keyof Rangee];
        if (valA == null) return 1;
        if (valB == null) return -1;
        const cmp = valA < valB ? -1 : valA > valB ? 1 : 0;
        return dir === 'asc' ? cmp : -cmp;
      });
    }

    return result;
  });

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredRangees().length / this.pageSize))
  );

  safePage = computed(() =>
    Math.min(this.currentPage(), this.totalPages())
  );

  pagedRangees = computed<Rangee[]>(() => {
    const start = (this.safePage() - 1) * this.pageSize;
    return this.filteredRangees().slice(start, start + this.pageSize);
  });

  pages = computed(() =>
    Array.from({ length: this.totalPages() }, (_, i) => i + 1)
  );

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

  ngOnInit(): void {
    this.loadAll();

    // ← CLEF DU FIX : écouter NavigationEnd sur /rangee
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
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  getSortIcon(column: keyof Rangee): string {
    if (this.sortColumn() !== column) return '↕';
    return this.sortDirection() === 'asc' ? '↑' : '↓';
  }

  goToPage(page: number): void {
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
