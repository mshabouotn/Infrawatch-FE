import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class OccupationService {

  private base = 'http://localhost:8086/api';

  constructor(private http: HttpClient) {}

  getDataCenters(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/datacenters`);
  }

  getSallesByDC(dcId: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/salles/datacenter/${dcId}`);
  }

  getRangeesBySalle(salleId: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/rangees/salle/${salleId}`);
  }

  getRacksByRangee(rangeeId: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/racks/rangee/${rangeeId}`);
  }


getPrediction(rackId: number) {
  return this.http.get<any>(`http://localhost:8000/predict/${rackId}?horizon_months=6`);
}



getServices(): Observable<any[]> {
  return this.http.get<any[]>(`${this.base}/services`);
}

getRacksByService(serviceId: number): Observable<any[]> {
  return this.http.get<any[]>(
    `${this.base}/occupation/service/${serviceId}`
  );
}


}
