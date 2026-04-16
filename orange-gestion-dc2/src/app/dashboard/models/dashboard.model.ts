// src/app/datacenter/models/dashboard.model.ts

export interface SalleStatsDTO {
  id: number;
  nomSalle: string;
  etatSalle: string;
  dataCenterId: number;
  nomDataCenter: string;
  totalRangees: number;
  totalRacks: number;
  totalServeurs: number;
  racksOccupes: number;
  racksReserves: number;
  racksLibres: number;
  tauxRacksOccupes: number;
  tauxRacksReserves: number;
  tauxRacksLibres: number;
 utotal: number;      // ← lowercase
  uoccupes: number;    // ← lowercase
  ureserves: number;   // ← lowercase
  ulibres: number;
  tauxUOccupes: number;
  tauxUReserves: number;
  tauxULibres: number;

  rangees?: RangeeStatsDTO[];
}

export interface DatacenterStatsDTO {
  id: number;
  nomDC: string;
  codeSite: string;
  adressePostale: string;
  localisationGPS: string;
  totalSallesServeurs: number;
  totalRacks: number;
  totalServeurs: number;
  racksOccupes: number;
  racksReserves: number;
  racksLibres: number;
  tauxRacksOccupes: number;
  tauxRacksReserves: number;
  tauxRacksLibres: number;
  utotal: number;      // ← lowercase
  uoccupes: number;    // ← lowercase
  ureserves: number;   // ← lowercase
  ulibres: number;
  tauxUOccupes: number;
  tauxUReserves: number;
  tauxULibres: number;
  sallesServeurs: SalleStatsDTO[];
}

export interface DashboardDTO {
  totalDatacenters: number;
  totalSallesServeurs: number;
  totalRacks: number;
  totalServeurs: number;
  racksOccupes: number;
  racksReserves: number;
  racksLibres: number;
  tauxRacksOccupes: number;
  tauxRacksReserves: number;
  tauxRacksLibres: number;
   utotal: number;      // ← lowercase
  uoccupes: number;    // ← lowercase
  ureserves: number;   // ← lowercase
  ulibres: number;
  tauxUOccupes: number;
  tauxUReserves: number;
  tauxULibres: number;
  datacenters: DatacenterStatsDTO[];
}

export interface RangeeStatsDTO {
  id: number;
  nomRangee: string;
  totalRacks: number;
  totalServeurs: number;
  racksOccupes: number;
  racksReserves: number;
  racksLibres: number;
  tauxRacksOccupes: number;
  tauxRacksReserves: number;
  tauxRacksLibres: number;
  utotal: number;     // ← lowercase
  uoccupes: number;  // ← lowercase
  ureserves: number; // ← lowercase
  ulibres: number;   // ← lowercase
  tauxUOccupes: number;
  tauxUReserves: number;
  tauxULibres: number;
}

export const ALERT_THRESHOLDS = {
  danger:  80,
  warning: 60,
};

export type AlertLevel = 'ok' | 'warning' | 'danger';

export function getAlertLevel(taux: number): AlertLevel {
  if (taux >= ALERT_THRESHOLDS.danger)  return 'danger';
  if (taux >= ALERT_THRESHOLDS.warning) return 'warning';
  return 'ok';
}
