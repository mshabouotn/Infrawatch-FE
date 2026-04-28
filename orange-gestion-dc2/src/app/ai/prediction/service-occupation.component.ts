import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { OccupationService } from './predict_service';
import { forkJoin } from 'rxjs';
import {
  NgApexchartsModule, ApexAxisChartSeries, ApexChart,
  ApexXAxis, ApexYAxis, ApexTooltip, ApexPlotOptions, ApexLegend, ApexGrid, ApexDataLabels
} from 'ng-apexcharts';
import { DatacenterService } from '../../datacenter/services/datacenter.service';
import { SalleService }      from '../../datacenter/services/salle.service';
import { RangeeService }     from '../../datacenter/services/rangee.service';
import { RackService }       from '../../datacenter/services/rack.service';

export type ServiceChartOptions = {
  series:      ApexAxisChartSeries;
  chart:       ApexChart;
  xaxis:       ApexXAxis;
  yaxis:       ApexYAxis;
  tooltip:     ApexTooltip;
  plotOptions: ApexPlotOptions;
  legend:      ApexLegend;
  grid:        ApexGrid;
  colors:      string[];
  dataLabels:  ApexDataLabels;
};

@Component({
  selector: 'app-service-occupation',
  standalone: true,
  imports: [CommonModule, NgApexchartsModule],
  templateUrl: './service-occupation.html',
  styleUrls: ['./service-occupation.scss']
})
export class ServiceOccupationComponent implements OnInit {

  // ── Données référentiel ──────────────────────────────────────────────────
  services    = signal<any[]>([]);
  datacenters = signal<any[]>([]);
  allSalles   = signal<any[]>([]);
  allRangees  = signal<any[]>([]);
  allRacks    = signal<any[]>([]);

  // ── Filtres ──────────────────────────────────────────────────────────────
  selectedServiceId = signal<number | null>(null);
  selectedService   = signal<any>(null);
  selectedDcId      = signal<number | null>(null);
  selectedSalleId   = signal<number | null>(null);
  selectedRangeeId  = signal<number | null>(null);
  selectedRackId    = signal<number | null>(null);

  // ── Computed : selects en cascade ────────────────────────────────────────
  filteredSalles = computed(() => {
    const dcId = this.selectedDcId();
    return dcId
      ? this.allSalles().filter(s => s.dataCenterId === dcId)
      : this.allSalles();
  });

  filteredRangees = computed(() => {
    const salleId = this.selectedSalleId();
    const dcId    = this.selectedDcId();

    let rangees: any[];
    if (salleId) {
      rangees = this.allRangees().filter(r => r.salleId === salleId);
    } else if (dcId) {
      const salleIds = new Set(this.filteredSalles().map(s => s.id));
      rangees = this.allRangees().filter(r => salleIds.has(r.salleId));
    } else {
      rangees = this.allRangees();
    }

    // ── Tri alphabétique A → Z ──
    return [...rangees].sort((a, b) =>
      (a.nom ?? '').localeCompare(b.nom ?? '', 'fr', { sensitivity: 'base' })
    );
  });

  filteredRacks = computed(() => {
    const rangeeId = this.selectedRangeeId();
    const salleId  = this.selectedSalleId();
    const dcId     = this.selectedDcId();

    if (rangeeId) return this.allRacks().filter(r => r.rangeeId === rangeeId);
    if (salleId)  return this.allRacks().filter(r => r.salleId  === salleId);
    if (dcId) {
      const salleIds = new Set(this.filteredSalles().map(s => s.id));
      return this.allRacks().filter(r => salleIds.has(r.salleId));
    }
    return this.allRacks();
  });

  // ── État chart ────────────────────────────────────────────────────────────
  racks        = signal<any[]>([]);
  loading      = signal(false);
  chartReady   = signal(false);
  chartOptions = signal<Partial<ServiceChartOptions> | null>(null);

  constructor(
    private occupationService: OccupationService,
    private dcSvc:             DatacenterService,
    private salleSvc:          SalleService,
    private rangeeSvc:         RangeeService,
    private rackSvc:           RackService,
  ) {}

  ngOnInit(): void {
    forkJoin({
      services:    this.occupationService.getServices(),
      datacenters: this.dcSvc.findAll(),
      salles:      this.salleSvc.findAll(),
      rangees:     this.rangeeSvc.findAll(),
      racks:       this.rackSvc.findAll(),
    }).subscribe({
      next: ({ services, datacenters, salles, rangees, racks }) => {
        this.services.set(services);
        this.datacenters.set(datacenters);
        this.allSalles.set(salles);
        this.allRangees.set(rangees);
        this.allRacks.set(racks);
      },
      error: err => console.error('Init error:', err)
    });
  }

  // ── Handlers filtres ──────────────────────────────────────────────────────
  onServiceChange(event: Event): void {
    const id  = Number((event.target as HTMLSelectElement).value) || null;
    const svc = this.services().find(s => s.id === id) ?? null;
    this.selectedServiceId.set(id);
    this.selectedService.set(svc);
    if (id) this.loadAndFilter();
    else    this.reset();
  }

  onDcChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedDcId.set(val ? Number(val) : null);
    this.selectedSalleId.set(null);
    this.selectedRangeeId.set(null);
    this.selectedRackId.set(null);
    if (this.selectedServiceId()) this.loadAndFilter();
  }

  onSalleChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedSalleId.set(val ? Number(val) : null);
    this.selectedRangeeId.set(null);
    this.selectedRackId.set(null);
    if (this.selectedServiceId()) this.loadAndFilter();
  }

  onRangeeChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedRangeeId.set(val ? Number(val) : null);
    this.selectedRackId.set(null);
    if (this.selectedServiceId()) this.loadAndFilter();
  }

  onRackChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedRackId.set(val ? Number(val) : null);
    if (this.selectedServiceId()) this.loadAndFilter();
  }

  resetFilters(): void {
    this.selectedDcId.set(null);
    this.selectedSalleId.set(null);
    this.selectedRangeeId.set(null);
    this.selectedRackId.set(null);
    if (this.selectedServiceId()) this.loadAndFilter();
  }

  // ── Chargement + filtrage ─────────────────────────────────────────────────
  private loadAndFilter(): void {
    const serviceId = this.selectedServiceId();
    if (!serviceId) return;

    this.loading.set(true);
    this.chartReady.set(false);

    this.occupationService.getRacksByService(serviceId).subscribe({
      next: (data) => {
        const filtered = this.applyFilters(data);
        this.racks.set(filtered);
        this.buildChart(filtered);
        this.loading.set(false);
        this.chartReady.set(true);
      },
      error: err => { console.error(err); this.loading.set(false); }
    });
  }

  private applyFilters(data: any[]): any[] {
    const dcId     = this.selectedDcId();
    const salleId  = this.selectedSalleId();
    const rangeeId = this.selectedRangeeId();
    const rackId   = this.selectedRackId();

    const dcName     = dcId     ? this.datacenters().find(d => d.id === dcId)?.nomDC     : null;
    const salleName  = salleId  ? this.allSalles().find(s => s.id === salleId)?.nomSalle : null;
    const rangeeName = rangeeId ? this.allRangees().find(r => r.id === rangeeId)?.nom    : null;
    const rackNum    = rackId   ? this.allRacks().find(r => r.id === rackId)?.numeroRack : null;

    return data.filter(r => {
      if (dcName     && r.nomDC?.trim()     !== dcName?.trim())    return false;
      if (salleName  && r.nomSalle?.trim()  !== salleName?.trim()) return false;
      if (rangeeName && r.nomRangee?.trim() !== rangeeName?.trim())return false;
      if (rackNum    != null && r.numeroRack !== rackNum)          return false;
      return true;
    });
  }

  private reset(): void {
    this.racks.set([]);
    this.chartReady.set(false);
    this.chartOptions.set(null);
  }

  // ── Construction du chart ─────────────────────────────────────────────────
  buildChart(data: any[]): void {
    const couleur = this.selectedService()?.couleur ?? '#378ADD';

    // Chemin sur 2 lignes pour réduire la longueur
    const categories = data.map(r => [
      `${r.nomDC} › ${r.nomSalle} › ${r.nomRangee} › `,
      ` ${r.numeroRack}${r.nomServiceRack ? ' (' + r.nomServiceRack + ')' : ''}`
    ]);

    const taux = data.map(r => r.taux);

    this.chartOptions.set({
      series: [{ name: 'Taux occupation', data: taux }],
      chart: {
        type: 'bar',
        height: Math.max(400, data.length * 80),
        toolbar: { show: false },
        animations: { enabled: true, speed: 600 },
        fontFamily: 'Inter, sans-serif',
      },
      colors: [couleur],
      plotOptions: {
        bar: {
          horizontal:   true,
          borderRadius: 5,
          dataLabels:   { position: 'center' }
        }
      },
      dataLabels: {
        enabled: true,
        formatter: (v: number) => v + '%',
        style: {
          fontSize:  '13px',
          fontWeight:'700',
          colors:    ['#ffffff']
        }
      },
      xaxis: {
        min: 0,
        max: 100,
        categories,
        labels: {
          formatter: (v: string) => v + '%',
          style: {
            fontSize:   '12px',
            fontWeight: '700',
            colors:     ['#374151']
          }
        },
        tickAmount: 10,
      },
      yaxis: {
        labels: {
          maxWidth: 260,
          style: {
            fontSize:   '11px',
            fontWeight: '700',
            colors:     ['#1e1b4b']
          }
        }
      },
      grid: {
        borderColor: '#f0f0f0',
        yaxis: { lines: { show: false } },
        xaxis: { lines: { show: true  } }
      },
      legend: { show: false },
      tooltip: {
        y: {
          formatter: (v: number, opts: any) => {
            const rack = data[opts.dataPointIndex];
            return `${v}% — ${rack.uService}/${rack.nombreU} U`;
          }
        }
      }
    });
  }

  getCouleur(): string {
    return this.selectedService()?.couleur ?? '#378ADD';
  }

  // ── Helpers template ──────────────────────────────────────────────────────
  isDcDisabled     = () => !this.selectedServiceId();
  isSalleDisabled  = () => !this.selectedDcId();
  isRangeeDisabled = () => !this.selectedSalleId();
  isRackDisabled   = () => !this.selectedRangeeId();
}
