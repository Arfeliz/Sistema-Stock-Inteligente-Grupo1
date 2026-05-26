import { Router } from 'express';
import type { Response } from 'express';
import bcrypt from 'bcryptjs';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import pool from '../db/index';
import { addAudit } from '../db/audit';
import { genId, parsePermissions } from '../db/utils';
import { authenticate, requireAdmin } from '../middleware/auth';
import type { AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireAdmin);

function mapUser(row: RowDataPacket) {
  return { ...row, permissions: parsePermissions(row.permissions) };
}

const USER_SELECT = `SELECT id, operator_id AS operatorId, name, email, role,
                           permissions, zona, estado, created_at AS createdAt
                    FROM users`;

// GET /api/admin/users
router.get('/users', async (_req: AuthRequest, res: Response): Promise<void> => {
  const [rows] = await pool.execute<RowDataPacket[]>(`${USER_SELECT} ORDER BY created_at`);
  res.json((rows as RowDataPacket[]).map(mapUser));
});

// POST /api/admin/users
router.post('/users', async (req: AuthRequest, res: Response): Promise<void> => {
  const { operatorId, name, email, role, permissions, zona, estado, password } = req.body as {
    operatorId?: string; name?: string; email?: string; role?: string;
    permissions?: string[]; zona?: string; estado?: string; password?: string;
  };
  if (!operatorId || !name || !email || !password) {
    res.status(400).json({ message: 'operatorId, name, email y password son requeridos' });
    return;
  }
  const id = genId();
  const hash = await bcrypt.hash(password, 10);
  try {
    await pool.execute(
      `INSERT INTO users (id, operator_id, name, email, role, permissions, zona, estado, password_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, operatorId, name, email, role ?? 'operator', JSON.stringify(permissions ?? []), zona ?? 'Sin asignar', estado ?? 'activo', hash],
    );
  } catch (err: unknown) {
    const mysqlErr = err as { code?: string };
    if (mysqlErr.code === 'ER_DUP_ENTRY') { res.status(409).json({ message: 'El ID de operador o email ya está en uso' }); return; }
    throw err;
  }
  await addAudit(req.user?.operatorId ?? '?', 'CREATE_USER', `users/${id}`, req.ip ?? '', 'exitoso');
  const [rows] = await pool.execute<RowDataPacket[]>(`${USER_SELECT} WHERE id = ?`, [id]);
  res.status(201).json(mapUser((rows as RowDataPacket[])[0]));
});

// PUT /api/admin/users/:id
router.put('/users/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const body = req.body as { name?: string; email?: string; role?: string; permissions?: string[]; zona?: string; estado?: string; password?: string };

  const sets: string[] = [];
  const vals: unknown[] = [];
  if (body.name        != null) { sets.push('name = ?');          vals.push(body.name); }
  if (body.email       != null) { sets.push('email = ?');         vals.push(body.email); }
  if (body.role        != null) { sets.push('role = ?');          vals.push(body.role); }
  if (body.permissions != null) { sets.push('permissions = ?');   vals.push(JSON.stringify(body.permissions)); }
  if (body.zona        != null) { sets.push('zona = ?');          vals.push(body.zona); }
  if (body.estado      != null) { sets.push('estado = ?');        vals.push(body.estado); }
  if (body.password    != null) { sets.push('password_hash = ?'); vals.push(await bcrypt.hash(body.password, 10)); }

  if (sets.length === 0) { res.status(400).json({ message: 'No hay campos para actualizar' }); return; }
  vals.push(id);

  const [result] = await pool.execute<ResultSetHeader>(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, vals as string[]);
  if ((result as ResultSetHeader).affectedRows === 0) { res.status(404).json({ message: 'Usuario no encontrado' }); return; }

  await addAudit(req.user?.operatorId ?? '?', 'UPDATE_USER', `users/${id}`, req.ip ?? '', 'exitoso');
  const [rows] = await pool.execute<RowDataPacket[]>(`${USER_SELECT} WHERE id = ?`, [id]);
  res.json(mapUser((rows as RowDataPacket[])[0]));
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  if (req.params.id === req.user?.id) { res.status(400).json({ message: 'No puedes eliminar tu propia cuenta' }); return; }
  const [result] = await pool.execute<ResultSetHeader>('DELETE FROM users WHERE id = ?', [req.params.id]);
  if ((result as ResultSetHeader).affectedRows === 0) { res.status(404).json({ message: 'Usuario no encontrado' }); return; }
  await addAudit(req.user?.operatorId ?? '?', 'DELETE_USER', `users/${req.params.id}`, req.ip ?? '', 'exitoso');
  res.status(204).send();
});

// GET /api/admin/audit
router.get('/audit', async (_req: AuthRequest, res: Response): Promise<void> => {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, timestamp, usuario, accion, recurso, ip, resultado FROM audit_log ORDER BY timestamp DESC LIMIT 500',
  );
  res.json(rows);
});

export default router;
