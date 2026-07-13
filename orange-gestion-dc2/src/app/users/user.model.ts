export interface User {
  id?: number;
  fullName: string;
  email: string;
  password?: string;
  role: 'ADMIN' | 'RESPONSABLE' | 'VISITEUR' | 'RESPONSABLE_ENVIRONNEMENT';
  enabled: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
}
