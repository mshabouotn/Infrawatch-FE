// src/app/datacenter/dashboard/service/dashboard-sse.service.ts

import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { DashboardDTO } from '../models/dashboard.model';

@Injectable({ providedIn: 'root' })
export class DashboardSseService implements OnDestroy {

  private readonly BASE_URL        = 'http://localhost:8086/api/dashboard/stream';
  private readonly RECONNECT_DELAY  = 5000;

  private eventSource:    EventSource | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private _dashboard$ = new BehaviorSubject<DashboardDTO | null>(null);
  private _connected$ = new BehaviorSubject<boolean>(false);
  private _lastUpdate$ = new BehaviorSubject<Date | null>(null);

  readonly dashboard$:  Observable<DashboardDTO | null> = this._dashboard$.asObservable();
  readonly connected$:  Observable<boolean>             = this._connected$.asObservable();
  readonly lastUpdate$: Observable<Date | null>         = this._lastUpdate$.asObservable();

  constructor(private zone: NgZone) {}

  // ── Connexion SSE avec JWT en query param ─────────────────────────────────
  connect(): void {
    if (this.eventSource) return;

    // EventSource ne supporte pas les headers custom
    // On passe le JWT en query param pour que le JwtAuthFilter le lise
    const token = localStorage.getItem('token') ?? '';
    const url   = token ? `${this.BASE_URL}?token=${encodeURIComponent(token)}` : this.BASE_URL;

    this.eventSource = new EventSource(url);

    this.eventSource.addEventListener('dashboard', (event: MessageEvent) => {
      this.zone.run(() => {
        try {
          const data: DashboardDTO = JSON.parse(event.data);
          this._dashboard$.next(data);
          this._connected$.next(true);
          this._lastUpdate$.next(new Date());
        } catch (e) {
          console.error('SSE parse error:', e);
        }
      });
    });

    this.eventSource.onopen = () => {
      this.zone.run(() => {
        this._connected$.next(true);
        if (this.reconnectTimer) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = null;
        }
        console.log('SSE connecté');
      });
    };

    this.eventSource.onerror = () => {
      this.zone.run(() => {
        this._connected$.next(false);
        this.disconnect();
        // Reconnexion automatique
        this.reconnectTimer = setTimeout(() => this.connect(), this.RECONNECT_DELAY);
        console.warn(`SSE déconnecté — reconnexion dans ${this.RECONNECT_DELAY / 1000}s`);
      });
    };
  }

  disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  ngOnDestroy(): void {
    this.disconnect();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
  }
}
