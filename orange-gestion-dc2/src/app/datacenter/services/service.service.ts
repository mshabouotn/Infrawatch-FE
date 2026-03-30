import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Service } from '../models/service.model';

@Injectable({ providedIn: 'root' })
export class ServiceService {
  private base = 'http://localhost:8086/api/services';

  constructor(private http: HttpClient) {}

  findAll(): Observable<Service[]> {
    return this.http.get<Service[]>(this.base);
  }

  findById(id: number): Observable<Service> {
    return this.http.get<Service>(`${this.base}/${id}`);
  }

  create(service: Service): Observable<Service> {
    return this.http.post<Service>(this.base, service);
  }

  update(id: number, service: Service): Observable<Service> {
    return this.http.put<Service>(`${this.base}/${id}`, service);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
