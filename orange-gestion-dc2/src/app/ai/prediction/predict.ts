import {
  Component, OnInit, OnDestroy,
  signal, computed
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { OccupationService } from './predict_service';

import {
  NgApexchartsModule,
  ApexAxisChartSeries,
  ApexChart,
  ApexXAxis,
  ApexYAxis,
  ApexTooltip,
  ApexPlotOptions,
  ApexLegend,
  ApexGrid,
  ApexStroke,
  ApexFill,
  ApexMarkers,
  ApexTheme
} from 'ng-apexcharts';

export type ChartOptions = {
  series:      ApexAxisChartSeries;
  chart:       ApexChart;
  xaxis:       ApexXAxis;
  yaxis:       ApexYAxis;
  tooltip:     ApexTooltip;
  plotOptions: ApexPlotOptions;
  legend:      ApexLegend;
  grid:        ApexGrid;
  colors:      string[];
  stroke:      ApexStroke;
  fill:        ApexFill;
  markers:     ApexMarkers;
  theme:       ApexTheme;
};

@Component({
  selector: 'app-occupation-chart',
  standalone: true,
  imports: [CommonModule, NgApexchartsModule],
  templateUrl: './predict.html',
  styleUrls:  ['./predict.scss']
})
export class OccupationChartComponent implements OnInit, OnDestroy {

  dataCenters = signal<any[]>([]);
  salles      = signal<any[]>([]);
  rangees     = signal<any[]>([]);
  racks       = signal<any[]>([]);

  selectedDCId     = signal<number | null>(null);
  selectedSalleId  = signal<number | null>(null);
  selectedRangeeId = signal<number | null>(null);
  selectedRackId   = signal<number | null>(null);

  selectedDCName     = signal('');
  selectedSalleName  = signal('');
  selectedRangeeName = signal('');
  selectedRackName   = signal('');

  tauxActuel = signal(0);
  tauxPredit = signal(0);
  loading    = signal(false);
  chartReady = signal(false);

  chartOptions = signal<Partial<ChartOptions> | null>(null);

  tendance = computed(() => {
    if (this.tauxPredit() > this.tauxActuel()) return '↑ En hausse';
    if (this.tauxPredit() < this.tauxActuel()) return '↓ En baisse';
    return '→ Stable';
  });

  tendanceClass = computed(() => {
    if (this.tauxPredit() > this.tauxActuel()) return 'up';
    if (this.tauxPredit() < this.tauxActuel()) return 'down';
    return 'stable';
  });

  alerteLabel = computed(() => {
    if (this.tauxPredit() >= 90) return '🔴 Critique';
    if (this.tauxPredit() >= 75) return '⚠ Bientôt plein';
    return '✓ Normal';
  });

  alerteClass = computed(() => {
    if (this.tauxPredit() >= 90) return 'critique';
    if (this.tauxPredit() >= 75) return 'warning';
    return 'normal';
  });

  constructor(private occupationService: OccupationService) {}

  ngOnInit(): void {
    this.occupationService.getDataCenters().subscribe({
      next: (dcs) => {
        this.dataCenters.set(dcs);
        if (dcs.length > 0) {
          this._loadSalles(dcs[0].id, dcs[0].nomDC);
        }
      },
      error: (err) => console.error('Erreur chargement DCs', err)
    });
  }

  onDCChange(event: Event): void {
    const dcId = Number((event.target as HTMLSelectElement).value);
    const dc   = this.dataCenters().find(d => d.id === dcId);
    this._loadSalles(dcId, dc?.nomDC ?? '');
  }

  private _loadSalles(dcId: number, nomDC: string): void {
    this.selectedDCId.set(dcId);
    this.selectedDCName.set(nomDC);
    this.salles.set([]);
    this.rangees.set([]);
    this.racks.set([]);
    this.selectedSalleId.set(null);
    this.selectedRangeeId.set(null);
    this.selectedRackId.set(null);
    this.chartReady.set(false);

    this.occupationService.getSallesByDC(dcId).subscribe({
      next: (salles) => this.salles.set(salles),
      error: (err)   => console.error('Erreur chargement salles', err)
    });
  }

  onSalleChange(event: Event): void {
    const salleId = Number((event.target as HTMLSelectElement).value);
    const salle   = this.salles().find(s => s.id === salleId);
    this._loadRangees(salleId, salle?.nomSalle ?? '');
  }

private _loadRangees(salleId: number, nomSalle: string): void {
    this.selectedSalleId.set(salleId);
    this.selectedSalleName.set(nomSalle);
    this.rangees.set([]);
    this.racks.set([]);
    this.selectedRangeeId.set(null);
    this.selectedRackId.set(null);
    this.chartReady.set(false);

    this.occupationService.getRangeesBySalle(salleId).subscribe({
      next: (rangees) => {
        // ── Tri alphabétique A → Z ──
        const sorted = [...rangees].sort((a, b) =>
          (a.nom ?? '').localeCompare(b.nom ?? '', 'fr', { sensitivity: 'base' })
        );
        this.rangees.set(sorted);
      },
      error: (err) => console.error('Erreur chargement rangées', err)
    });
  }
  onRangeeChange(event: Event): void {
    const rangeeId = Number((event.target as HTMLSelectElement).value);
    const rangee   = this.rangees().find(r => r.id === rangeeId);
    this._loadRacks(rangeeId, rangee?.nom ?? '');
  }

  private _loadRacks(rangeeId: number, nomRangee: string): void {
    this.selectedRangeeId.set(rangeeId);
    this.selectedRangeeName.set(nomRangee);
    this.racks.set([]);
    this.selectedRackId.set(null);
    this.chartReady.set(false);

    this.occupationService.getRacksByRangee(rangeeId).subscribe({
      next: (racks) => this.racks.set(racks),
      error: (err)  => console.error('Erreur chargement racks', err)
    });
  }

  onRackChange(event: Event): void {
    const rackId = Number((event.target as HTMLSelectElement).value);
    const rack   = this.racks().find(r => r.id === rackId);
    this.selectedRackId.set(rackId);
    this.selectedRackName.set(rack?.nomRack ?? '');
    this.loadPrediction(rackId);
  }

  loadPrediction(rackId: number): void {
    this.loading.set(true);
    this.chartReady.set(false);

    this.occupationService.getPrediction(rackId).subscribe({
      next: (res) => {
        this.tauxActuel.set(res.tauxActuel);
        this.tauxPredit.set(res.tauxPreditJ30);
        this.loading.set(false);
        this.buildChart(res.data);
        this.chartReady.set(true);
      },
      error: (err) => {
        console.error('Erreur prédiction', err);
        this.loading.set(false);
      }
    });
  }

  buildChart(data: any[]): void {
    const historique = data.filter(d => !d.isPrediction);
    const prediction = data.filter(d =>  d.isPrediction);

    const labels   = [...historique.map(d => d.date), ...prediction.map(d => d.date)];
    const dataHist = [...historique.map(d => d.taux), ...Array(prediction.length).fill(null)];
    const dataPred = [...Array(historique.length).fill(null), ...prediction.map(d => d.taux)];

    this.chartOptions.set({
      series: [
        { name: 'Historique réel', data: dataHist },
        { name: 'Prédiction IA',   data: dataPred }
      ],
      chart: {
        type:       'area',
        height:     350,
        background: '#1a1f2e',
        toolbar:    { show: false },
        animations: { enabled: true, speed: 800 }
      },
      colors: ['#4B6FFF', '#7B5EA7'],
      stroke: {
        curve: 'smooth',
        width: 2
      },
      fill: {
        type: 'gradient',
        gradient: {
          type:           'vertical',
          shadeIntensity: 0.8,
          opacityFrom:    0.85,
          opacityTo:      0.2,
          stops:          [0, 100]
        }
      },
      markers: {
        size:         4,
        colors:       ['#ffffff'],
        strokeColors: ['#4B6FFF'],
        strokeWidth:  2,
        hover:        { size: 6 }
      },
      plotOptions: {},
      xaxis: {
        categories: labels,
        labels: {
          rotate: -45,
          style:  { fontSize: '11px', colors: '#6b7280' },
          formatter: (val: string) => {
            if (!val) return '';
            const [year, month] = val.split('-');
            const mois = ['Jan','Fév','Mar','Avr','Mai','Juin',
                          'Juil','Aoû','Sep','Oct','Nov','Déc'];
            return mois[parseInt(month) - 1] + ' ' + year;
          }
        },
        axisBorder: { show: false },
        axisTicks:  { show: false }
      },
      yaxis: {
        min: 0,
        max: 100,
        labels: {
          formatter: (v: number) => v + '%',
          style:     { fontSize: '11px', colors: '#6b7280' }
        }
      },
      grid: {
        borderColor: '#2d3348',
        yaxis:       { lines: { show: true } }
      },
      legend: {
        position:   'top',
        markers:    { shape: 'circle' },
        fontFamily: 'Inter, Segoe UI, sans-serif',
        fontSize:   '12px',
        labels:     { colors: '#9ca3af' }
      },
      tooltip: {
        theme: 'dark',
        y:     { formatter: (v: number) => v !== null ? v + '%' : 'N/A' }
      },
      theme: {
        mode: 'dark'
      }
    });
  }

  ngOnDestroy(): void {}
}
