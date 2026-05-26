import { Router } from 'express';
import type { Response } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import pool from '../db/index';
import { genId } from '../db/utils';
import { authenticate } from '../middleware/auth';
import type { AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

// GET /api/historial
router.get('/', async (_req: AuthRequest, res: Response): Promise<void> => {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, timestamp, tipo,
            producto_id AS productoId, producto_nombre AS productoNombre,
            cantidad, ubicacion, operador, nota
     FROM historial ORDER BY timestamp DESC LIMIT 500`,
  );
  res.json(rows);
});

// POST /api/historial
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { tipo, productoId, productoNombre, cantidad, ubicacion, nota } = req.body as {
    tipo?: string; productoId?: string; productoNombre?: string; cantidad?: number; ubicacion?: string; nota?: string;
  };
  if (!tipo || !productoId || !productoNombre || cantidad == null || !ubicacion) {
    res.status(400).json({ message: 'tipo, productoId, productoNombre, cantidad y ubicacion son requeridos' });
    return;
  }
  const id = genId();
  await pool.execute(
    `INSERT INTO historial (id, tipo, producto_id, producto_nombre, cantidad, ubicacion, operador, nota)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, tipo, productoId, productoNombre, Number(cantidad), ubicacion, req.user?.operatorId ?? 'sistema', nota ?? null],
  );
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, timestamp, tipo, producto_id AS productoId, producto_nombre AS productoNombre,
            cantidad, ubicacion, operador, nota FROM historial WHERE id = ?`,
    [id],
  );
  res.status(201).json((rows as RowDataPacket[])[0]);
});

export default router;
