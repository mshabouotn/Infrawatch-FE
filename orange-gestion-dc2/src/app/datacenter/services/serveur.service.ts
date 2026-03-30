import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ServeurDTO } from '../models/serveur.model';
import { DataCenter } from '../models/datacenter.model';
import { Salle } from '../models/salle.model';
import { Rangee } from '../models/rangee.model';
import { Rack } from '../models/rack.model';

@Injectable({ providedIn: 'root' })
export class ServeurService {
  private base = 'http://localhost:8086/api/serveurs';

  constructor(private http: HttpClient) {}

  findAll(): Observable<ServeurDTO[]> {
    return this.http.get<ServeurDTO[]>(this.base);
  }

  findById(id: number): Observable<ServeurDTO> {
    return this.http.get<ServeurDTO>(`${this.base}/${id}`);
  }

  searchByNom(nom: string): Observable<ServeurDTO[]> {
    return this.http.get<ServeurDTO[]>(`${this.base}/search/nom`, { params: { nom } });
  }

  searchByFournisseur(fournisseur: string): Observable<ServeurDTO[]> {
    return this.http.get<ServeurDTO[]>(`${this.base}/search/fournisseur`, { params: { fournisseur } });
  }

  searchByService(nomService: string): Observable<ServeurDTO[]> {
    return this.http.get<ServeurDTO[]>(`${this.base}/search/service`, { params: { nomService } });
  }

  create(serveur: ServeurDTO): Observable<ServeurDTO> {
     console.log('Appel API create avec:', serveur);
    return this.http.post<ServeurDTO>(this.base, serveur);
  }

  update(id: number, serveur: ServeurDTO): Observable<ServeurDTO> {
    return this.http.put<ServeurDTO>(`${this.base}/${id}`, serveur);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }


}
