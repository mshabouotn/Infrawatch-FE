// src/app/datacenter/dashboard/service/alert.service.ts
// Service singleton partagé — les alertes du dashboard remontent dans le layout

import { Injectable, signal, computed } from '@angular/core';
import { AlertLevel } from '../models/dashboard.model';

export interface AlertItem {
  dcNom:   string;
  message: string;
  level:   AlertLevel;
}

@Injectable({ providedIn: 'root' })
export class AlertService {

  private readonly _alerts     = signal<AlertItem[]>([]);
  private readonly _panelOpen  = signal<boolean>(false);

  // Lecture publique
  readonly alerts     = this._alerts.asReadonly();
  readonly panelOpen  = this._panelOpen.asReadonly();
  readonly alertCount = computed(() => this._alerts().length);
  readonly hasAlerts  = computed(() => this._alerts().length > 0);
  readonly dangerCount = computed(() =>
    this._alerts().filter(a => a.level === 'danger').length
  );

  // ── Actions ────────────────────────────────────────────────────────────────
  setAlerts(alerts: AlertItem[]): void {
    this._alerts.set(alerts);
  }

  addAlert(alert: AlertItem): void {
    this._alerts.update(list => {
      // Évite les doublons
      const exists = list.some(a => a.dcNom === alert.dcNom && a.message === alert.message);
      return exists ? list : [...list, alert];
    });
  }

  dismiss(index: number): void {
    this._alerts.update(list => list.filter((_, i) => i !== index));
  }

  clearAll(): void {
    this._alerts.set([]);
    this._panelOpen.set(false);
  }

  togglePanel(): void  { this._panelOpen.update(v => !v); }
  openPanel(): void    { this._panelOpen.set(true); }
  closePanel(): void   { this._panelOpen.set(false); }
}
