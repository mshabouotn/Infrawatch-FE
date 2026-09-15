import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { EvaluationChargeDTO, PDU, PDUConfig, RackEnergySummary, ScopeEnergy } from './pdu.model';

@Injectable({ providedIn: 'root' })
export class PduService {
  private readonly baseUrl = 'http://localhost:8086/api/pdus';
  private readonly configUrl = 'http://localhost:8086/api/pdu-config';

  constructor(private http: HttpClient) {}

  // ── PDU CRUD ──────────────────────────────────────────────────────────────

  findAll(): Observable<PDU[]> {
    return this.http.get<PDU[]>(this.baseUrl);
  }

  findById(id: number): Observable<PDU> {
    return this.http.get<PDU>(`${this.baseUrl}/${id}`);
  }

  findByRack(rackId: number): Observable<PDU[]> {
    return this.http.get<PDU[]>(`${this.baseUrl}/rack/${rackId}`);
  }

  getRackEnergy(rackId: number): Observable<RackEnergySummary> {
    return this.http.get<RackEnergySummary>(`${this.baseUrl}/rack/${rackId}/energy`);
  }

  getSalleEnergy(salleId: number): Observable<ScopeEnergy> {
    return this.http.get<ScopeEnergy>(`${this.baseUrl}/salle/${salleId}/energy`);
  }

  getDatacenterEnergy(dcId: number): Observable<ScopeEnergy> {
    return this.http.get<ScopeEnergy>(`${this.baseUrl}/datacenter/${dcId}/energy`);
  }

  update(id: number, pdu: PDU): Observable<PDU> {
    const payload = {
      typeCourant: pdu.typeCourant,
      phasage: pdu.phasage,
      dijA: pdu.dij_a,
      amperageA: pdu.amperage_a,
      dijB: pdu.dij_b,
      amperageB: pdu.amperage_b,
      rackId: pdu.rackIdInput,
    };
    return this.http.put<PDU>(`${this.baseUrl}/${id}`, payload);
  }

  create(pdu: PDU): Observable<PDU> {
    const payload = {
      typeCourant: pdu.typeCourant,
      phasage: pdu.phasage,
      dijA: pdu.dij_a,
      amperageA: pdu.amperage_a,
      dijB: pdu.dij_b,
      amperageB: pdu.amperage_b,
      rackId: pdu.rackIdInput,
    };
    return this.http.post<PDU>(this.baseUrl, payload);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  evaluerCharge(id: number): Observable<string> {
    return this.http.get(`${this.baseUrl}/${id}/charge`, { responseType: 'text' });
  }

  evaluerChargeAvecNouveauServeur(
    pduId: number,
    consommationW?: number,
    excludeServeurId?: number | null,
  ): Observable<EvaluationChargeDTO> {
    let params = new HttpParams();
    if (consommationW != null) {
      params = params.set('consommationNouveauServeurW', consommationW.toString());
    }
    if (excludeServeurId != null) {
      params = params.set('excludeServeurId', excludeServeurId.toString());
    }
    return this.http.get<EvaluationChargeDTO>(`${this.baseUrl}/${pduId}/evaluation`, { params });
  }

  // ── PDU CONFIG ────────────────────────────────────────────────────────────

  getConfig(): Observable<PDUConfig> {
    return this.http.get<PDUConfig>(this.configUrl);
  }

  updateConfig(config: PDUConfig): Observable<PDUConfig> {
    return this.http.put<PDUConfig>(this.configUrl, config);
  }

  resetConfig(): Observable<PDUConfig> {
    return this.http.post<PDUConfig>(`${this.configUrl}/reset`, {});
  }
}
