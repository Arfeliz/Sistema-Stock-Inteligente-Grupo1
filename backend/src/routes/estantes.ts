import { Router } from 'express';
import type { Response } from 'express';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import pool from '../db/index';
import { addAudit } from '../db/audit';
import { recalcEstado } from '../db/utils';
import { authenticate } from '../middleware/auth';
import type { AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

// GET /api/estantes
router.get('/', async (_req: AuthRequest, res: Response): Promise<void> => {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT codigo_ubicacion, producto_nombre AS producto, nivel, stock, estado FROM estantes ORDER BY codigo_ubicacion',
  );
  res.json(rows);
});

// POST /api/estantes/modulo — create a new module with N levels
router.post('/modulo', async (req: AuthRequest, res: Response): Promise<void> => {
  const { zona, modulo, niveles } = req.body as { zona?: string; modulo?: string; niveles?: number };
  if (!zona || !modulo || !niveles || niveles < 1) {
    res.status(400).json({ message: 'zona, modulo y niveles son requeridos' });
    return;
  }

  const nuevos = [];
  for (let n = 1; n <= Number(niveles); n++) {
    const codigo = `EST-${zona.toUpperCase()}-${modulo.toUpperCase()}-N${n}`;
    try {
      await pool.execute(
        `INSERT INTO estantes (codigo_ubicacion, producto_nombre, nivel, stock, estado) VALUES (?, '(vacío)', ?, 0, 'AGOTADO')`,
        [codigo, `Nivel ${n}`],
      );
      nuevos.push({ codigo_ubicacion: codigo, producto: '(vacío)', nivel: `Nivel ${n}`, stock: 0, estado: 'AGOTADO' });
    } catch (err: unknown) {
      const mysqlErr = err as { code?: string };
      if (mysqlErr.code === 'ER_DUP_ENTRY') {
        res.status(409).json({ message: `El módulo ${modulo} ya existe en la zona ${zona}` });
        return;
      }
      throw err;
    }
  }

  await addAudit(req.user?.operatorId ?? '?', 'CREATE_MODULO', `estantes/${zona}/${modulo}`, req.ip ?? '', 'exitoso');
  res.status(201).json(nuevos);
});

// POST /api/estantes — add a single level
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { codigo_ubicacion, producto, nivel, stock, estado } = req.body as {
    codigo_ubicacion?: string; producto?: string; nivel?: string; stock?: number; estado?: string;
  };
  if (!codigo_ubicacion) {
    res.status(400).json({ message: 'codigo_ubicacion es requerido' });
    return;
  }
  try {
    await pool.execute(
      `INSERT INTO estantes (codigo_ubicacion, producto_nombre, nivel, stock, estado) VALUES (?, ?, ?, ?, ?)`,
      [codigo_ubicacion, producto ?? '(vacío)', nivel ?? '', Number(stock ?? 0), estado ?? 'AGOTADO'],
    );
  } catch (err: unknown) {
    const mysqlErr = err as { code?: string };
    if (mysqlErr.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ message: 'codigo_ubicacion ya existe' });
      return;
    }
    throw err;
  }
  await addAudit(req.user?.operatorId ?? '?', 'CREATE_ESTANTE', `estantes/${codigo_ubicacion}`, req.ip ?? '', 'exitoso');
  res.status(201).json({ codigo_ubicacion, producto: producto ?? '(vacío)', nivel: nivel ?? '', stock: Number(stock ?? 0), estado: estado ?? 'AGOTADO' });
});

// PUT /api/estantes/:codigo
router.put('/:codigo', async (req: AuthRequest, res: Response): Promise<void> => {
  const codigo = req.params.codigo;

  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT codigo_ubicacion, producto_nombre AS producto, nivel, stock, estado FROM estantes WHERE codigo_ubicacion = ?',
    [codigo],
  );
  const current = (rows as RowDataPacket[])[0];
  if (!current) {
    res.status(404).json({ message: 'Estante no encontrado' });
    return;
  }

  const body = req.body as { producto?: string; stock?: number; estado?: string };
  const nuevoProducto = body.producto ?? current.producto;
  const nuevoStock    = body.stock != null ? Number(body.stock) : Number(current.stock);

  let nuevoEstado: string = body.estado ?? 'NORMAL';
  if (!body.estado) {
    const [pRows] = await pool.execute<RowDataPacket[]>(
      'SELECT stock_minimo FROM productos WHERE nombre = ?', [nuevoProducto],
    );
    const prod = (pRows as RowDataPacket[])[0];
    nuevoEstado = recalcEstado(nuevoStock, prod ? Number(prod.stock_minimo) : 0);
  }

  await pool.execute(
    'UPDATE estantes SET producto_nombre = ?, stock = ?, estado = ? WHERE codigo_ubicacion = ?',
    [nuevoProducto, nuevoStock, nuevoEstado, codigo],
  );

  await addAudit(req.user?.operatorId ?? '?', 'UPDATE_ESTANTE', `estantes/${codigo}`, req.ip ?? '', 'exitoso');
  res.json({ codigo_ubicacion: codigo, producto: nuevoProducto, nivel: current.nivel, stock: nuevoStock, estado: nuevoEstado });
});

// DELETE /api/estantes/modulo/:moduloId — MUST be registered BEFORE /:codigo
router.delete('/modulo/:moduloId', async (req: AuthRequest, res: Response): Promise<void> => {
  const prefix = `EST-${req.params.moduloId.toUpperCase()}-%`;
  const [result] = await pool.execute<ResultSetHeader>(
    'DELETE FROM estantes WHERE codigo_ubicacion LIKE ?', [prefix],
  );
  if ((result as ResultSetHeader).affectedRows === 0) {
    res.status(404).json({ message: 'Módulo no encontrado' });
    return;
  }
  await addAudit(req.user?.operatorId ?? '?', 'DELETE_MODULO', `estantes/modulo/${req.params.moduloId}`, req.ip ?? '', 'exitoso');
  res.status(204).send();
});

// DELETE /api/estantes/:codigo — AFTER /modulo/:moduloId
router.delete('/:codigo', async (req: AuthRequest, res: Response): Promise<void> => {
  const [result] = await pool.execute<ResultSetHeader>(
    'DELETE FROM estantes WHERE codigo_ubicacion = ?', [req.params.codigo],
  );
  if ((result as ResultSetHeader).affectedRows === 0) {
    res.status(404).json({ message: 'Estante no encontrado' });
    return;
  }
  await addAudit(req.user?.operatorId ?? '?', 'DELETE_ESTANTE', `estantes/${req.params.codigo}`, req.ip ?? '', 'exitoso');
  res.status(204).send();
});

export default router;
