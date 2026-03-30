import {
  Component, OnInit, OnDestroy,
  ChangeDetectionStrategy, ChangeDetectorRef, inject,
  signal, computed
} from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { NgApexchartsModule } from 'ng-apexcharts';
import {
  ApexChart, ApexNonAxisChartSeries, ApexDataLabels,
  ApexLegend, ApexTooltip, ApexPlotOptions, ApexStroke,
  ApexFill, ApexResponsive
} from 'ng-apexcharts';

import { DashboardSseService } from './service/dashboard-sse.service';
import { AlertService } from './service/alert.service';
import {
  DashboardDTO, DatacenterStatsDTO, SalleStatsDTO,
  getAlertLevel, AlertLevel
} from './models/dashboard.model';
import { AuthService } from '../auth/services/auth.service';

export type ChartOptions = {
  series:      ApexNonAxisChartSeries;
  chart:       ApexChart;
  labels:      string[];
  colors:      string[];
  dataLabels:  ApexDataLabels;
  legend:      ApexLegend;
  tooltip:     ApexTooltip;
  plotOptions: ApexPlotOptions;
  stroke:      ApexStroke;
  fill:        ApexFill;
  responsive:  ApexResponsive[];
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, DatePipe, NgApexchartsModule,RouterModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit, OnDestroy {

  private sseService   = inject(DashboardSseService);
  private cdr          = inject(ChangeDetectorRef);
  private alertService = inject(AlertService);
  private router = inject(Router);
  private authService = inject(AuthService);

  // ── Signals ──────────────────────────────────────────────────────────────
  readonly dashboard    = signal<DashboardDTO | null>(null);
  readonly connected    = signal<boolean>(false);
  readonly lastUpdate   = signal<Date | null>(null);
  readonly loading      = signal<boolean>(true);
  readonly currentTime  = signal<Date>(new Date());
  readonly selectedDcId = signal<number | null>(null);
  readonly drillDc      = signal<DatacenterStatsDTO | null>(null);
  readonly alerts       = signal<{ dcNom: string; message: string; level: AlertLevel }[]>([]);

  // ── Computed ─────────────────────────────────────────────────────────────
  readonly filteredDcs = computed<DatacenterStatsDTO[]>(() => {
    const d  = this.dashboard();
    const id = this.selectedDcId();
    if (!d) return [];
    return id === null ? d.datacenters : d.datacenters.filter(dc => dc.id === id);
  });

  readonly filteredSalles = computed<SalleStatsDTO[]>(() =>
    this.filteredDcs().flatMap(dc => dc.sallesServeurs ?? [])
  );

  // ── Charts ────────────────────────────────────────────────────────────────
  chartsReady = false;

  globalRackChart: Partial<ChartOptions> | null = null;
  globalUChart:    Partial<ChartOptions> | null = null;
  dcCharts    = new Map<number, { rack: Partial<ChartOptions>; u: Partial<ChartOptions> }>();
  salleCharts = new Map<number, { rack: Partial<ChartOptions>; u: Partial<ChartOptions> }>();

  readonly BADGE_CLASSES = ['b-blue', 'b-green', 'b-amber', 'b-pink', 'b-purple'];

  private subs       = new Subscription();
  private clockTimer: ReturnType<typeof setInterval> | null = null;

  // ── Init ──────────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.sseService.connect();

    this.subs.add(this.sseService.dashboard$.subscribe(data => {
      if (!data) return;

      this.chartsReady = false;
      this.cdr.markForCheck();

      setTimeout(() => {
        this.dashboard.set(data);
        this.loading.set(false);
        this.salleCharts = new Map();
        this.buildAllCharts(data);
        this.checkAlerts(data);
        this.chartsReady = true;
        this.cdr.markForCheck();
      }, 0);
    }));

    this.subs.add(this.sseService.connected$.subscribe(c => {
      this.connected.set(c); this.cdr.markForCheck();
    }));

    this.subs.add(this.sseService.lastUpdate$.subscribe(d => {
      this.lastUpdate.set(d); this.cdr.markForCheck();
    }));

    this.clockTimer = setInterval(() => {
      this.currentTime.set(new Date()); this.cdr.markForCheck();
    }, 1000);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.sseService.disconnect();
    if (this.clockTimer) clearInterval(this.clockTimer);
  }

  // ── Actions ───────────────────────────────────────────────────────────────
  selectDc(id: number | null): void {
    this.selectedDcId.set(id); this.cdr.markForCheck();
  }
  openDrill(dc: DatacenterStatsDTO): void {
  this.router.navigate(['/datacenter', dc.id, 'salles']);
}
  closeDrill(): void                       { this.drillDc.set(null); this.cdr.markForCheck(); }
  dismissAlert(i: number): void {
    this.alerts.update(list => list.filter((_, idx) => idx !== i));
    this.cdr.markForCheck();
  }

  // ── Alertes ───────────────────────────────────────────────────────────────
  private checkAlerts(data: DashboardDTO): void {
    const list: { dcNom: string; message: string; level: AlertLevel }[] = [];
    data.datacenters.forEach(dc => {
      const lvl = getAlertLevel(dc.tauxRacksOccupes);
      if (lvl === 'danger')
        list.push({ dcNom: dc.nomDC, message: `Racks à ${dc.tauxRacksOccupes}% — capacité critique !`, level: 'danger' });
      else if (lvl === 'warning')
        list.push({ dcNom: dc.nomDC, message: `Racks à ${dc.tauxRacksOccupes}% — à surveiller.`, level: 'warning' });
      (dc.sallesServeurs ?? []).forEach(s => {
        if (getAlertLevel(s.tauxRacksOccupes) === 'danger')
          list.push({ dcNom: `${dc.nomDC} › ${s.nomSalle}`, message: `Racks à ${s.tauxRacksOccupes}% — salle critique !`, level: 'danger' });
      });
    });
    this.alerts.set(list);
    this.alertService.setAlerts(list); // ← envoie au layout
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  getAlertLevel(taux: number): AlertLevel { return getAlertLevel(taux); }
  getBadgeClass(i: number): string        { return this.BADGE_CLASSES[i % this.BADGE_CLASSES.length]; }
  trackById(_: number, item: { id: number }): number { return item.id; }

  // ── Construction charts ───────────────────────────────────────────────────
  private buildAllCharts(d: DashboardDTO): void {

    this.globalRackChart = this.makeDonut(
      [d.racksOccupes, d.racksReserves, d.racksLibres],
      ['#E24B4A', '#BA7517', '#1D9E75'],
      [d.racksOccupes, d.racksReserves, d.racksLibres],
      `${d.totalRacks}`, 'racks', 200
    );

    this.globalUChart = this.makeDonut(
      [d.uoccupes, d.ureserves, d.ulibres],
      ['#534AB7', '#185FA5', '#1D9E75'],
      [d.uoccupes, d.ureserves, d.ulibres],
      `${d.utotal}`, 'unités U', 200
    );

    const newDcCharts = new Map<number, { rack: Partial<ChartOptions>; u: Partial<ChartOptions> }>();
    d.datacenters.forEach(dc => {
      const rackColors = getAlertLevel(dc.tauxRacksOccupes) === 'danger'
        ? ['#E24B4A', '#BA7517', '#1D9E75']
        : ['#E24B4A', '#BA7517', '#1D9E75'];

      newDcCharts.set(dc.id, {
        rack: this.makeDonut(
          [dc.racksOccupes, dc.racksReserves, dc.racksLibres],
          rackColors,
          [dc.racksOccupes, dc.racksReserves, dc.racksLibres],
          `${dc.tauxRacksOccupes}%`, 'Racks', 200
        ),
        u: this.makeDonut(
          [dc.uoccupes, dc.ureserves, dc.ulibres],
          ['#534AB7', '#185FA5', '#1D9E75'],
          [dc.uoccupes, dc.ureserves, dc.ulibres],
          `${dc.tauxUOccupes}%`, 'unités U', 200
        )
      });

      (dc.sallesServeurs ?? []).forEach(s => {
        const lvl = getAlertLevel(s.tauxRacksOccupes);
        const sc  = lvl === 'danger'  ? ['#E24B4A', '#BA7517', '#1D9E75']
                  : lvl === 'warning' ? ['#E24B4A', '#BA7517', '#1D9E75']
                  : ['#E24B4A', '#BA7517', '#1D9E75'];

        this.salleCharts.set(s.id, {
          rack: this.makeDonut(
            [s.racksOccupes, s.racksReserves, s.racksLibres],
            sc,
            [s.racksOccupes, s.racksReserves, s.racksLibres],
            `${s.tauxRacksOccupes}%`, '', 110
          ),
          u: this.makeDonut(
            [s.uoccupes, s.ureserves, s.ulibres],
            ['#534AB7', '#185FA5', '#1D9E75'],
            [s.uoccupes, s.ureserves, s.ulibres],
            `${s.tauxUOccupes}%`, '', 110
          )
        });
      });
    });
    this.dcCharts = newDcCharts;
  }

  // ── Factory camembert ─────────────────────────────────────────────────────
  private makeDonut(
    series: number[],
    colors: string[],
    rawData: number[],
    centerVal: string,
    centerLbl: string,
    size: number
  ): Partial<ChartOptions> {
    return {
      series,
      chart: {
        type: 'donut',
        width:  size,
        height: size,
        animations: { enabled: false },
        toolbar:    { show: false },
        background: 'transparent',
        parentHeightOffset: 0
      },
      labels: ['Occupé', 'Réservé', 'Libre'],
      colors,
      plotOptions: {
        pie: {
          donut: {
            size: '60%',
            labels: {
              show: true,
              total: {
                show:       true,
                label:      centerLbl,
                fontSize:   size > 150 ? '12px' : '10px',
                fontFamily: "'Arial Narrow', Arial, sans-serif",
                fontWeight: 400,
                color:      '#6b6b66',
                formatter:  () => centerVal
              },
              value: { show: false }
            }
          }
        }
      },
      dataLabels: { enabled: false },
      stroke:     { width: 3, colors: ['#ffffff'] },
      fill:       { type: 'solid' },
      legend:     { show: false },
      tooltip: {
        enabled: true,
        fillSeriesColor: false,
        style: {
          fontFamily: "'Arial Narrow', Arial, sans-serif",
          fontSize:   '12px'
        },
        y: {
          formatter: (val: number) => {
            const total = rawData.reduce((a, b) => a + b, 0);
            const pct   = total > 0 ? ((val / total) * 100).toFixed(1) : '0';
            return `${val} (${pct}%)`;
          }
        }
      },
      responsive: []
    };
  }

  // ── Getters charts ────────────────────────────────────────────────────────
  getDcRackChart(dcId: number):    Partial<ChartOptions> { return this.dcCharts.get(dcId)?.rack    ?? {}; }
  getDcUChart(dcId: number):       Partial<ChartOptions> { return this.dcCharts.get(dcId)?.u       ?? {}; }
  getSalleRackChart(id: number):   Partial<ChartOptions> { return this.salleCharts.get(id)?.rack   ?? {}; }
  getSalleUChart(id: number):      Partial<ChartOptions> { return this.salleCharts.get(id)?.u      ?? {}; }

   isAdmin(): boolean {
    const role = this.authService.getRole();
    return role === 'ADMIN' || role === 'ROLE_ADMIN';
  }
}
