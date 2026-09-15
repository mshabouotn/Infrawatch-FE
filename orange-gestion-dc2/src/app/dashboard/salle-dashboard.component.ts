import {
  Component, OnInit, OnDestroy,
  ChangeDetectionStrategy, ChangeDetectorRef, inject,
  signal, computed
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { NgApexchartsModule } from 'ng-apexcharts';

import { DashboardSseService } from '../dashboard/service/dashboard-sse.service';
import { AlertService } from '../dashboard/service/alert.service';
import {
  DashboardDTO, DatacenterStatsDTO, SalleStatsDTO,
  getAlertLevel, AlertLevel
} from '../dashboard/models/dashboard.model';
import { ChartOptions } from '../dashboard/dashboard.component';
import {
  ApexChart, ApexNonAxisChartSeries, ApexDataLabels,
  ApexLegend, ApexTooltip, ApexPlotOptions, ApexStroke,
  ApexFill, ApexResponsive
} from 'ng-apexcharts';
import { SalleService } from '../datacenter/services/salle.service';
import { Salle } from '../datacenter/models/salle.model';
import { AuthService } from '../auth/services/auth.service';
import { PduService } from '../pdu/pdu.service';
import { ScopeEnergy } from '../pdu/pdu.model';
import { formatPowerRatio, powerUsagePercent } from '../pdu/power-format';

@Component({
  selector: 'app-salle-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgApexchartsModule,RouterLink],
  templateUrl: './salle-dashboard.component.html',
  styleUrls: ['./salle-dashboard.component.scss']
})
export class SalleDashboardComponent implements OnInit, OnDestroy {

  private sseService   = inject(DashboardSseService);
  private cdr          = inject(ChangeDetectorRef);
  private alertService = inject(AlertService);
  private route        = inject(ActivatedRoute);
  private router       = inject(Router);
    private authService = inject(AuthService);
    private pduService  = inject(PduService);



  // ── Signals ───────────────────────────────────────────────────────────────
  readonly dc      = signal<DatacenterStatsDTO | null>(null);
  readonly loading = signal<boolean>(true);
  readonly selectedDcId = signal<number | null>(null);
  readonly powerEnergy = signal<ScopeEnergy | null>(null);

  readonly powerLabel = computed(() => {
    const energy = this.powerEnergy();
    if (!energy) return '— / —';
    return formatPowerRatio(energy.usedW, energy.availableW);
  });

  readonly powerPercent = computed(() => {
    const energy = this.powerEnergy();
    if (!energy) return null;
    return powerUsagePercent(energy.usedW, energy.availableW);
  });

  readonly powerPartial = computed(() => this.powerEnergy()?.qualiteDonnees === 'INSUFFICIENT');

  // ── Charts ────────────────────────────────────────────────────────────────
  chartsReady = false;
  globalRackChart: Partial<ChartOptions> | null = null;
  globalUChart:    Partial<ChartOptions> | null = null;
  salleCharts = new Map<number, { rack: Partial<ChartOptions>; u: Partial<ChartOptions> }>();

  private dcId!: number;
  private subs = new Subscription();

  // ── Computed ──────────────────────────────────────────────────────────────
  readonly filteredDcs = computed<DatacenterStatsDTO[]>(() => {
    const d = this.dc();
    return d ? [d] : [];
  });

  ngOnInit(): void {
    this.dcId = Number(this.route.snapshot.paramMap.get('id'));
    this.loadPowerEnergy(this.dcId);

    this.sseService.connect();

    this.subs.add(this.sseService.dashboard$.subscribe(data => {
      if (!data) return;

      const found = data.datacenters.find(d => d.id === this.dcId) ?? null;

      this.chartsReady = false;
      this.cdr.markForCheck();

      setTimeout(() => {
        this.dc.set(found);
        this.loading.set(false);
        if (found) {
          this.buildCharts(found);
        }
        this.chartsReady = true;
        this.cdr.markForCheck();
      }, 0);
    }));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  goBack(): void {
    this.router.navigate(['/dashboard']);
  }

  private loadPowerEnergy(dcId: number): void {
    this.pduService.getDatacenterEnergy(dcId).subscribe({
      next: energy => {
        this.powerEnergy.set(energy);
        this.cdr.markForCheck();
      },
      error: () => {
        this.powerEnergy.set(null);
        this.cdr.markForCheck();
      },
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  getAlertLevel(taux: number): AlertLevel { return getAlertLevel(taux); }
  trackById(_: number, item: { id: number }): number { return item.id; }
  getSalleRackChart(id: number): Partial<ChartOptions> { return this.salleCharts.get(id)?.rack ?? {}; }
  getSalleUChart(id: number):    Partial<ChartOptions> { return this.salleCharts.get(id)?.u    ?? {}; }

  // ── Build charts ──────────────────────────────────────────────────────────
  private buildCharts(dc: DatacenterStatsDTO): void {

    // Charts globaux du DC (toutes salles confondues)
    this.globalRackChart = this.makeDonut(
      [dc.racksOccupes, dc.racksReserves, dc.racksLibres],
      ['#810000', '#BA7517', '#1D9E75'],
      [dc.racksOccupes, dc.racksReserves, dc.racksLibres],
      `${dc.totalRacks}`, 'racks', 200
    );

    this.globalUChart = this.makeDonut(
      [dc.uoccupes, dc.ureserves, dc.ulibres],
      ['#534AB7', '#185FA5', '#1D9E75'],
      [dc.uoccupes, dc.ureserves, dc.ulibres],
      `${dc.utotal}`, 'unités U', 200
    );

    // Charts par salle
    this.salleCharts = new Map();
    (dc.sallesServeurs ?? []).forEach(s => {
      const lvl = getAlertLevel(s.tauxRacksOccupes);
      const sc  = lvl === 'danger'  ? ['#7c0303', '#BA7517', '#1D9E75']
                : lvl === 'warning' ? ['#7f0101', '#BA7517', '#1D9E75']
                : ['#930101', '#BA7517', '#1D9E75'];

      this.salleCharts.set(s.id, {
        rack: this.makeDonut(
          [s.racksOccupes, s.racksReserves, s.racksLibres],
          sc,
          [s.racksOccupes, s.racksReserves, s.racksLibres],
          `${s.tauxRacksOccupes}%`, 'racks', 200
        ),
        u: this.makeDonut(
          [s.uoccupes, s.ureserves, s.ulibres],
          ['#534AB7', '#185FA5', '#1D9E75'],
          [s.uoccupes, s.ureserves, s.ulibres],
          `${s.tauxUOccupes}%`, 'unités U', 200
        )
      });
    });

  }

  private makeDonut(
    series: number[], colors: string[], rawData: number[],
    centerVal: string, centerLbl: string, size: number
  ): Partial<ChartOptions> {
    return {
      series,
      chart: {
        type: 'donut', width: size, height: size,
        animations: { enabled: false },
        toolbar: { show: false },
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
                show: true, label: centerLbl,
                fontSize: size > 150 ? '12px' : '10px',
                fontFamily: "'Arial Narrow', Arial, sans-serif",
                fontWeight: 400, color: '#6b6b66',
                formatter: () => centerVal
              },
              value: { show: false }
            }
          }
        }
      },
      dataLabels: { enabled: false },
      stroke: { width: 3, colors: ['#ffffff'] },
      fill: { type: 'solid' },
      legend: { show: false },
      tooltip: {
        enabled: true, fillSeriesColor: false,
        style: { fontFamily: "'Arial Narrow', Arial, sans-serif", fontSize: '12px' },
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

  goToSalle(salleId: number): void {
  this.router.navigate(['/sallesview', salleId]);
}


isAdmin(): boolean {
    const role = this.authService.getRole();
    console.log('Rôle utilisateur:', role); // Pour déboguer
    return role === 'ADMIN';
  }
}
