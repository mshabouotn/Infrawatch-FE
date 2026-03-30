import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { UPositionDTO } from '../models/UPosition.model';


@Injectable({
  providedIn: 'root'
})
export class UPositionService {

  private apiUrl = 'http://localhost:8086/api/u-positions';

  constructor(private http: HttpClient) { }

  // CREATE
  createUPosition(uPosition: UPositionDTO): Observable<UPositionDTO> {
    return this.http.post<UPositionDTO>(this.apiUrl, uPosition);
  }

  // READ ALL
  getAllUPositions(): Observable<UPositionDTO[]> {
    return this.http.get<UPositionDTO[]>(this.apiUrl);
  }

  // READ BY ID
  getUPositionById(id: number): Observable<UPositionDTO> {
    return this.http.get<UPositionDTO>(`${this.apiUrl}/${id}`);
  }

  // READ BY RACK
  getUByRack(rackId: number): Observable<UPositionDTO[]> {
    return this.http.get<UPositionDTO[]>(`${this.apiUrl}/rack/${rackId}`);
  }

  // UPDATE
  updateUPosition(id: number, uPosition: UPositionDTO): Observable<UPositionDTO> {
    return this.http.put<UPositionDTO>(`${this.apiUrl}/${id}`, uPosition);
  }

  // DELETE
  deleteUPosition(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
