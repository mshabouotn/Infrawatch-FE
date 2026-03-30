import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {  User } from '../user.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  private http = inject(HttpClient);
  private readonly API_URL = 'http://localhost:8086/api/admin/users';
   private readonly AUTH_URL = 'http://localhost:8086/api/auth';

  findAll(): Observable<User[]> {
    return this.http.get<User[]>(this.API_URL);
  }

  findById(id: number): Observable<User> {
    return this.http.get<User>(`${this.API_URL}/${id}`);
  }

  create(user: User): Observable<User> {
    return this.http.post<User>(this.API_URL, user);
  }

  update(id: number, user: User): Observable<User> {
    return this.http.put<User>(`${this.API_URL}/${id}`, user);
  }



  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/${id}`);
  }


   verifyPassword(email: string, password: string): Observable<{ token: string }> {
    return this.http.post<{ token: string }>(
      `${this.AUTH_URL}/login`,
      { email, password }
    );
  }



}
