import pool from './index';
import { genId } from './utils';

/** Insert an audit entry without throwing (best-effort). */
export async function addAudit(
  usuario: string,
  accion: string,
  recurso: string,
  ip: string,
  resultado: 'exitoso' | 'fallido',
): Promise<void> {
  try {
    await pool.execute(
      'INSERT INTO audit_log (id, usuario, accion, recurso, ip, resultado) VALUES (?, ?, ?, ?, ?, ?)',
      [genId(), usuario, accion, recurso, ip, resultado],
    );
  } catch (err) {
    console.error('[Audit] Failed to log entry:', err);
  }
}
