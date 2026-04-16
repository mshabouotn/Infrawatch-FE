import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlacementResponse } from './Chat.models';


@Component({
  selector: 'app-placement-result',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="result-card">
      <!-- Header -->
      <div class="result-header">
        <div class="result-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="2" y="3" width="20" height="14" rx="2"/>
            <line x1="8" y1="21" x2="16" y2="21"/>
            <line x1="12" y1="17" x2="12" y2="21"/>
          </svg>
        </div>
        <div>
          <div class="result-title">Emplacement recommandé</div>
          <div class="result-subtitle">{{ result.nomDC }}</div>
        </div>
        <div class="result-badge">Optimal</div>
      </div>

      <!-- Localisation -->
      <div class="location-path">
  <span class="loc-item">{{ result.nomDC }}</span>
  <span class="loc-sep">›</span>
  <span class="loc-item">{{ result.nomSalle }}</span>
  <span class="loc-sep">›</span>
  <span class="loc-item">{{ result.nomRangee }}</span>
  <span class="loc-sep">›</span>
  <span class="loc-item">{{ result.nomRack }}</span>
  <span class="loc-sep">›</span>
  <span class="loc-item primary">U{{ result.positionsU?.join(', U') }}</span>
</div>

      <!-- Stats grid -->
      <div class="stats-grid">
        <div class="stat-cell">
          <div class="stat-label">Rack</div>
          <div class="stat-value">#{{ result.numeroRack }}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-label">Positions U</div>
          <div class="stat-value">U{{ result.positionsU?.join(', U') }}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-label">Alimentation</div>
          <div class="stat-value">{{ result.alimentation }}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-label">Conso. rack actuelle</div>
          <div class="stat-value">{{ result.consommationRackActuelleKW }} kW</div>
        </div>
      </div>

      <!-- Raison -->
      <div class="reason-box">
        <div class="reason-label">Justification IA</div>
        <div class="reason-text">{{ result.raisonPrincipale }}</div>
      </div>

      <!-- Alternatives -->
      <div *ngIf="result.alternatives?.length" class="alt-section">
        <div class="alt-title">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="9,18 15,12 9,6"/>
          </svg>
          {{ result.alternatives.length }} alternative(s)
        </div>
        <div *ngFor="let alt of result.alternatives" class="alt-item">
          <div class="alt-name">{{ alt.nomRack }} — {{ alt.nomRangee }}</div>
          <div class="alt-pos">U{{ alt.positionsU?.join(', U') }}</div>
          <div class="alt-reason">{{ alt.raison }}</div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .result-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
      font-size: 13px;
      margin-top: 8px;
    }
    .result-header {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 14px 16px;
      border-bottom: 1px solid var(--border);
      background: rgba(0,163,102,0.06);
    }
    .result-icon {
      width: 34px; height: 34px;
      border-radius: 8px;
      background: rgba(0,163,102,0.12);
      color: #00a366;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .result-title { font-weight: 600; font-size: 14px; color: var(--text-primary); }
    .result-subtitle { font-size: 12px; color: var(--text-muted); margin-top: 1px; }
    .result-badge {
      margin-left: auto;
      background: rgba(0,163,102,0.12);
      color: #00a366;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 20px;
      letter-spacing: 0.3px;
    }
    .location-path {
      display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
      padding: 10px 16px;
      border-bottom: 1px solid var(--border);
      font-size: 12px;
    }
    .loc-item { color: var(--text-muted); }
    .loc-item.primary { color: #00a366; font-weight: 600; }
    .loc-sep { color: var(--border); }
    .stats-grid {
      display: grid; grid-template-columns: repeat(4, 1fr);
      border-bottom: 1px solid var(--border);
    }
    .stat-cell {
      padding: 12px 16px;
      border-right: 1px solid var(--border);
    }
    .stat-cell:last-child { border-right: none; }
    .stat-label { font-size: 11px; color: var(--text-muted); margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
    .stat-value { font-weight: 600; font-size: 13px; color: var(--text-primary); }
    .reason-box { padding: 12px 16px; border-bottom: 1px solid var(--border); }
    .reason-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); margin-bottom: 6px; }
    .reason-text { color: var(--text-secondary); line-height: 1.5; }
    .alt-section { padding: 12px 16px; }
    .alt-title {
      display: flex; align-items: center; gap: 6px;
      font-size: 12px; font-weight: 600; color: var(--text-muted);
      margin-bottom: 10px;
    }
    .alt-item {
      padding: 8px 10px;
      border: 1px solid var(--border);
      border-radius: 8px;
      margin-bottom: 6px;
    }
    .alt-name { font-weight: 600; font-size: 12px; color: var(--text-primary); }
    .alt-pos { font-size: 11px; color: #00a366; margin: 2px 0; }
    .alt-reason { font-size: 12px; color: var(--text-muted); }
  `]
})
export class PlacementResultComponent {
  @Input() result!: PlacementResponse;
}
