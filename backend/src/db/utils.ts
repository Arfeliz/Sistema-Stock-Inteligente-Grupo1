import crypto from 'crypto';

export const genId = (): string => crypto.randomUUID();

export function recalcEstado(
  stock: number,
  stockMinimo: number,
): 'NORMAL' | 'ALERTA' | 'AGOTADO' {
  if (stock <= Math.floor(stockMinimo * 0.2)) return 'AGOTADO';
  if (stock <= stockMinimo) return 'ALERTA';
  return 'NORMAL';
}

/** Normalise MySQL JSON column — can arrive as string or already-parsed array. */
export function parsePermissions(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw as string[];
  if (typeof raw === 'string') {
    try { return JSON.parse(raw) as string[]; } catch { return []; }
  }
  return [];
}
