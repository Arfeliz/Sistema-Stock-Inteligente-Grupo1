import { Router } from 'express';
import type { Response } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import pool from '../db/index';
import { addAudit } from '../db/audit';
import { genId } from '../db/utils';
import { authenticate } from '../middleware/auth';
import type { AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

// GET /api/productos
router.get('/', async (_req: AuthRequest, res: Response): Promise<void> => {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, nombre, codigo, categoria, stock_minimo AS stockMinimo, unidad FROM productos ORDER BY nombre',
  );
  res.json(rows);
});

// POST /api/productos
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { nombre, codigo, categoria, stockMinimo, unidad } = req.body as {
    nombre?: string; codigo?: string; categoria?: string; stockMinimo?: number; unidad?: string;
  };
  if (!nombre || !codigo || !categoria || !unidad || stockMinimo == null) {
    res.status(400).json({ message: 'Todos los campos son requeridos' });
    return;
  }

  const id = genId();
  try {
    await pool.execute(
      'INSERT INTO productos (id, nombre, codigo, categoria, stock_minimo, unidad) VALUES (?, ?, ?, ?, ?, ?)',
      [id, nombre, codigo, categoria, Number(stockMinimo), unidad],
    );
  } catch (err: unknown) {
    const mysqlErr = err as { code?: string };
    if (mysqlErr.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ message: 'El nombre o código del producto ya existe' });
      return;
    }
    throw err;
  }

  await pool.execute(
    'INSERT INTO alertas_config (producto_id, umbral_alerta, umbral_agotado) VALUES (?, ?, ?)',
    [id, Number(stockMinimo), Math.floor(Number(stockMinimo) * 0.2)],
  );

  await addAudit(req.user?.operatorId ?? '?', 'CREATE_PRODUCTO', `productos/${id}`, req.ip ?? '', 'exitoso');
  res.status(201).json({ id, nombre, codigo, categoria, stockMinimo: Number(stockMinimo), unidad });
});

// PUT /api/productos/:id
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;

  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT nombre FROM productos WHERE id = ?', [id],
  );
  const current = (rows as RowDataPacket[])[0];
  if (!current) {
    res.status(404).json({ message: 'Producto no encontrado' });
    return;
  }

  const { nombre, codigo, categoria, stockMinimo, unidad } = req.body as {
    nombre?: string; codigo?: string; categoria?: string; stockMinimo?: number; unidad?: string;
  };

  try {
    await pool.execute(
      `UPDATE productos SET
         nombre       = COALESCE(?, nombre),
         codigo       = COALESCE(?, codigo),
         categoria    = COALESCE(?, categoria),
         stock_minimo = COALESCE(?, stock_minimo),
         unidad       = COALESCE(?, unidad)
       WHERE id = ?`,
      [nombre ?? null, codigo ?? null, categoria ?? null, stockMinimo != null ? Number(stockMinimo) : null, unidad ?? null, id],
    );
  } catch (err: unknown) {
    const mysqlErr = err as { code?: string };
    if (mysqlErr.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ message: 'El nombre o código ya está en uso por otro producto' });
      return;
    }
    throw err;
  }

  if (nombre && nombre !== current.nombre) {
    await pool.execute(
      'UPDATE estantes SET producto_nombre = ? WHERE producto_nombre = ?',
      [nombre, current.nombre],
    );
  }

  const [updated] = await pool.execute<RowDataPacket[]>(
    'SELECT id, nombre, codigo, categoria, stock_minimo AS stockMinimo, unidad FROM productos WHERE id = ?', [id],
  );
  await addAudit(req.user?.operatorId ?? '?', 'UPDATE_PRODUCTO', `productos/${id}`, req.ip ?? '', 'exitoso');
  res.json((updated as RowDataPacket[])[0]);
});

// DELETE /api/productos/:id
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT nombre FROM productos WHERE id = ?', [req.params.id],
  );
  const prod = (rows as RowDataPacket[])[0];
  if (!prod) {
    res.status(404).json({ message: 'Producto no encontrado' });
    return;
  }

  await pool.execute(
    `UPDATE estantes SET producto_nombre = '(vacío)', stock = 0, estado = 'AGOTADO' WHERE producto_nombre = ?`,
    [prod.nombre],
  );
  await pool.execute('DELETE FROM productos WHERE id = ?', [req.params.id]);

  await addAudit(req.user?.operatorId ?? '?', 'DELETE_PRODUCTO', `productos/${req.params.id}`, req.ip ?? '', 'exitoso');
  res.status(204).send();
});

export default router;
