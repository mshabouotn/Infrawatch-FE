import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ChatRequest, PlacementRequest, PlacementResponse } from './Chat.models';


@Injectable({ providedIn: 'root' })
export class ChatApiService {
  private readonly BASE = 'http://localhost:8086/api/ai';

  constructor(private http: HttpClient) {}

  sendChat(req: ChatRequest): Observable<{ response: string }> {
    return this.http.post<{ response: string }>(`${this.BASE}/chat`, req);
  }

  requestPlacement(req: PlacementRequest): Observable<PlacementResponse> {
    return this.http.post<PlacementResponse>(`${this.BASE}/placement/recommander`, req);
  }
}
