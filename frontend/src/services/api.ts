// ── Centralized API service ───────────────────────────────────────────────────
// All calls go to VITE_API_URL (defaults to http://localhost:3000/api).
// The JWT token is read from localStorage and attached automatically.

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';

function getToken(): string | null {
  return localStorage.getItem('auth_token');
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  requiresAuth = true,
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (requiresAuth) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return undefined as T;

  const data = await res.json();
  if (!res.ok) throw new Error(data.message ?? `HTTP ${res.status}`);
  return data as T;
}

// ── Typed helpers ─────────────────────────────────────────────────────────────
const get  = <T>(path: string, auth = true) => request<T>('GET',    path, undefined, auth);
const post = <T>(path: string, body: unknown, auth = true) => request<T>('POST',   path, body, auth);
const put  = <T>(path: string, body: unknown) => request<T>('PUT',    path, body);
const del  = (path: string)                  => request<void>('DELETE', path, undefined);

// ── Auth ──────────────────────────────────────────────────────────────────────
export interface LoginPayload   { operatorId: string; password: string; remember?: boolean }
export interface RegisterPayload { operatorId: string; name: string; email: string; password: string }
export interface AuthResponse   { token: string; user: ApiUser }

export interface ApiUser {
  id: string;
  operatorId: string;
  name: string;
  email: string;
  role: 'admin' | 'operator' | 'viewer';
  permissions: string[];
  zona: string;
  estado: 'activo' | 'inactivo';
}

export const authApi = {
  login:          (payload: LoginPayload)    => post<AuthResponse>('/auth/login',   payload, false),
  register:       (payload: RegisterPayload) => post<AuthResponse>('/auth/register', payload, false),
  forgotPassword: (email: string)            => post<{ message: string }>('/auth/forgot-password', { email }, false),
  logout:         ()                         => post<void>('/auth/logout', {}),
  me:             ()                         => get<ApiUser>('/auth/me'),
};

// ── Productos ─────────────────────────────────────────────────────────────────
export interface ApiProducto {
  id: string; nombre: string; codigo: string;
  categoria: string; stockMinimo: number; unidad: string;
}

export const productosApi = {
  getAll:  ()                                     => get<ApiProducto[]>('/productos'),
  create:  (body: Omit<ApiProducto, 'id'>)        => post<ApiProducto>('/productos', body),
  update:  (id: string, body: Omit<ApiProducto, 'id'>) => put<ApiProducto>(`/productos/${id}`, body),
  remove:  (id: string)                           => del(`/productos/${id}`),
};

// ── Estantes ──────────────────────────────────────────────────────────────────
export interface ApiEstanteItem {
  codigo_ubicacion: string; producto: string;
  nivel: string; stock: number; estado: 'NORMAL' | 'ALERTA' | 'AGOTADO';
}

export const estantesApi = {
  getAll:       ()                                              => get<ApiEstanteItem[]>('/estantes'),
  createModulo: (zona: string, modulo: string, niveles: number) => post<ApiEstanteItem[]>('/estantes/modulo', { zona, modulo, niveles }),
  create:       (body: ApiEstanteItem)                          => post<ApiEstanteItem>('/estantes', body),
  update:       (codigo: string, body: Partial<ApiEstanteItem>) => put<ApiEstanteItem>(`/estantes/${codigo}`, body),
  remove:       (codigo: string)                                => del(`/estantes/${encodeURIComponent(codigo)}`),
  removeModulo: (moduloId: string)                              => del(`/estantes/modulo/${encodeURIComponent(moduloId)}`),
};

// ── Alertas config ────────────────────────────────────────────────────────────
export interface ApiAlertaConfig {
  productoId: string; umbralAlerta: number; umbralAgotado: number;
  notificacionEmail: boolean; notificacionSonido: boolean;
}

export const alertasApi = {
  getAll:  ()                                              => get<ApiAlertaConfig[]>('/config/alertas'),
  getById: (productoId: string)                            => get<ApiAlertaConfig>(`/config/alertas/${productoId}`),
  update:  (productoId: string, body: Partial<ApiAlertaConfig>) => put<ApiAlertaConfig>(`/config/alertas/${productoId}`, body),
};

// ── Admin: Users ──────────────────────────────────────────────────────────────
export const adminApi = {
  getUsers:    ()                          => get<ApiUser[]>('/admin/users'),
  createUser:  (body: Omit<ApiUser, 'id'> & { password: string }) => post<ApiUser>('/admin/users', body),
  updateUser:  (id: string, body: Partial<ApiUser & { password: string }>) => put<ApiUser>(`/admin/users/${id}`, body),
  deleteUser:  (id: string)                => del(`/admin/users/${id}`),
  getAudit:    ()                          => get<AuditEntry[]>('/admin/audit'),
};

export interface AuditEntry {
  id: string; timestamp: string; usuario: string;
  accion: string; recurso: string; ip: string;
  resultado: 'exitoso' | 'fallido';
}

// ── Historial ─────────────────────────────────────────────────────────────────
export interface ApiHistorialEntry {
  id: string; timestamp: string; tipo: 'entrada' | 'salida' | 'ajuste';
  productoId: string; productoNombre: string;
  cantidad: number; ubicacion: string; operador: string; nota?: string;
}

export const historialApi = {
  getAll:  ()                                                  => get<ApiHistorialEntry[]>('/historial'),
  create:  (body: Omit<ApiHistorialEntry, 'id' | 'timestamp' | 'operador'>) => post<ApiHistorialEntry>('/historial', body),
};
