import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Salle } from '../models/salle.model';

@Injectable({ providedIn: 'root' })
export class SalleService {
  private http = inject(HttpClient);
  private baseUrl = 'http://localhost:8086/api/salles';

  findAll(): Observable<Salle[]> {
    return this.http.get<Salle[]>(this.baseUrl);
  }

  findById(id: number): Observable<Salle> {
    return this.http.get<Salle>(`${this.baseUrl}/${id}`);
  }

  findByDC(dcId: number): Observable<Salle[]> {
    return this.http.get<Salle[]>(`${this.baseUrl}/datacenter/${dcId}`);
  }

  findByType(type: string): Observable<Salle[]> {
    return this.http.get<Salle[]>(`${this.baseUrl}/type/${type}`);
  }

  search(nom: string): Observable<Salle[]> {
    return this.http.get<Salle[]>(`${this.baseUrl}/search`, { params: new HttpParams().set('nom', nom) });
  }

  create(dto: Salle, photo?: File): Observable<Salle> {
    const form = new FormData();
    form.append('salle', new Blob([JSON.stringify(dto)], { type: 'application/json' }));
    if (photo) form.append('photo', photo);
    return this.http.post<Salle>(this.baseUrl, form);
  }

  update(id: number, dto: Salle, photo?: File, removePhoto?: boolean): Observable<Salle> {
    const form = new FormData();

    const dtoWithFlag: Salle = { ...dto, removePhoto: removePhoto ?? dto.removePhoto ?? false };
    form.append('salle', new Blob([JSON.stringify(dtoWithFlag)], { type: 'application/json' }));
    if (photo) form.append('photo', photo);
    return this.http.put<Salle>(`${this.baseUrl}/${id}`, form);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
