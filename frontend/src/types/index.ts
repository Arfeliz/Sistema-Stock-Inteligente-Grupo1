/**
 * Tipos compartidos de la aplicación
 */

export interface User {
  id: string;
  operatorId: string;
  name: string;
  role: string;
  permissions: string[];
}

export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  loading: boolean;
  error: string | null;
}

export interface LoginCredentials {
  operatorId: string;
  password: string;
  remember: boolean;
}

export interface Producto {
  id: string;
  nombre: string;
  ean?: string;
  precio: number;
  stock: number;
}

export interface ConfiguracionAlerta {
  productoId: string;
  umbralAlerta: number;
  umbralAgotado: number;
  notificacionEmail: boolean;
  notificacionSonido: boolean;
}

export interface ReglasAlerta {
  umbralAlerta: number;
  umbralAgotado: number;
  notificacionEmail: boolean;
  notificacionSonido: boolean;
  intervaloPolling: number;
}
