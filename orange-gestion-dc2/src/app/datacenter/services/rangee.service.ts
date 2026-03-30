import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Rangee } from '../models/rangee.model';

@Injectable({ providedIn: 'root' })
export class RangeeService {
  private base = 'http://localhost:8086/api/rangees';

  constructor(private http: HttpClient) {}

  findAll(): Observable<Rangee[]> {
    return this.http.get<Rangee[]>(this.base);
  }

  findById(id: number): Observable<Rangee> {
    return this.http.get<Rangee>(`${this.base}/${id}`);
  }

  findBySalle(salleId: number): Observable<Rangee[]> {
    return this.http.get<Rangee[]>(`${this.base}/salle/${salleId}`);
  }

  create(rangee: Rangee): Observable<Rangee> {
    return this.http.post<Rangee>(this.base, rangee);
  }

  update(id: number, rangee: Rangee): Observable<Rangee> {
    return this.http.put<Rangee>(`${this.base}/${id}`, rangee);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
