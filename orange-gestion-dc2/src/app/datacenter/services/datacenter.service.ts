import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DataCenter } from '../models/datacenter.model';

@Injectable({ providedIn: 'root' })
export class DatacenterService {
  private http = inject(HttpClient);
  private baseUrl = 'http://localhost:8086/api/datacenters';

  findAll(): Observable<DataCenter[]> {
    return this.http.get<DataCenter[]>(this.baseUrl);
  }

  findById(id: number): Observable<DataCenter> {
    return this.http.get<DataCenter>(`${this.baseUrl}/${id}`);
  }

  search(nom: string): Observable<DataCenter[]> {
    return this.http.get<DataCenter[]>(`${this.baseUrl}/search`, { params: new HttpParams().set('nom', nom) });
  }

  findByEtat(etat: string): Observable<DataCenter[]> {
    return this.http.get<DataCenter[]>(`${this.baseUrl}/etat/${etat}`);
  }

  create(dto: DataCenter, planFile?: File): Observable<DataCenter> {
    const form = new FormData();
    form.append('dc', new Blob([JSON.stringify(dto)], { type: 'application/json' }));
    if (planFile) form.append('planDC', planFile);
    return this.http.post<DataCenter>(this.baseUrl, form);
  }

  update(id: number, dto: DataCenter, planFile?: File): Observable<DataCenter> {
    const form = new FormData();
    form.append('dc', new Blob([JSON.stringify(dto)], { type: 'application/json' }));
    if (planFile) form.append('planDC', planFile);
    return this.http.put<DataCenter>(`${this.baseUrl}/${id}`, form);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}





