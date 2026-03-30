import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Rack } from '../models/rack.model';

@Injectable({ providedIn: 'root' })
export class RackService {
  private base = 'http://localhost:8086/api/racks';

  constructor(private http: HttpClient) {}

  findAll(): Observable<Rack[]> {
    return this.http.get<Rack[]>(this.base);

  }

  findById(id: number): Observable<Rack> {
    return this.http.get<Rack>(`${this.base}/${id}`);
  }

  findByRangee(rangeeId: number): Observable<Rack[]> {
    return this.http.get<Rack[]>(`${this.base}/rangee/${rangeeId}`);
  }

  create(rack: Rack): Observable<Rack> {
    return this.http.post<Rack>(this.base, rack);
  }

  update(id: number, rack: Rack): Observable<Rack> {
    return this.http.put<Rack>(`${this.base}/${id}`, rack);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
