// ── Shared Types ─────────────────────────────────────────────────────────────

export interface User {
  id: string;
  operatorId: string;
  name: string;
  email: string;
  role: 'admin' | 'operator' | 'viewer';
  permissions: string[];
  zona: string;
  estado: 'activo' | 'inactivo';
  passwordHash: string;
  createdAt: string;
}

export interface Producto {
  id: string;
  nombre: string;
  codigo: string;
  categoria: string;
  stockMinimo: number;
  unidad: string;
}

export interface EstanteItem {
  codigo_ubicacion: string;
  producto: string;
  nivel: string;
  stock: number;
  estado: 'NORMAL' | 'ALERTA' | 'AGOTADO';
}

export interface ConfiguracionAlerta {
  productoId: string;
  umbralAlerta: number;
  umbralAgotado: number;
  notificacionEmail: boolean;
  notificacionSonido: boolean;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  usuario: string;
  accion: string;
  recurso: string;
  ip: string;
  resultado: 'exitoso' | 'fallido';
}

export interface HistorialEntry {
  id: string;
  timestamp: string;
  tipo: 'entrada' | 'salida' | 'ajuste';
  productoId: string;
  productoNombre: string;
  cantidad: number;
  ubicacion: string;
  operador: string;
  nota?: string;
}

// Extended request with authenticated user
export interface AuthRequest extends Express.Request {
  user?: Omit<User, 'passwordHash'>;
}
