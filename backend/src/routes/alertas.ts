import { Router } from 'express';
import type { Response } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import pool from '../db/index';
import { addAudit } from '../db/audit';
import { authenticate } from '../middleware/auth';
import type { AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

function mapAlerta(r: RowDataPacket) {
  return { ...r, notificacionEmail: Boolean(r.notificacionEmail), notificacionSonido: Boolean(r.notificacionSonido) };
}

const ALERTA_SELECT = `SELECT producto_id AS productoId,
        umbral_alerta AS umbralAlerta, umbral_agotado AS umbralAgotado,
        notificacion_email AS notificacionEmail, notificacion_sonido AS notificacionSonido
   FROM alertas_config`;

// GET /api/config/alertas
router.get('/alertas', async (_req: AuthRequest, res: Response): Promise<void> => {
  const [rows] = await pool.execute<RowDataPacket[]>(ALERTA_SELECT);
  res.json((rows as RowDataPacket[]).map(mapAlerta));
});

// GET /api/config/alertas/:productoId
router.get('/alertas/:productoId', async (req: AuthRequest, res: Response): Promise<void> => {
  const [rows] = await pool.execute<RowDataPacket[]>(`${ALERTA_SELECT} WHERE producto_id = ?`, [req.params.productoId]);
  const row = (rows as RowDataPacket[])[0];
  if (!row) { res.status(404).json({ message: 'Configuración no encontrada' }); return; }
  res.json(mapAlerta(row));
});

// PUT /api/config/alertas/:productoId
router.put('/alertas/:productoId', async (req: AuthRequest, res: Response): Promise<void> => {
  const { productoId } = req.params;
  const body = req.body as { umbralAlerta?: number; umbralAgotado?: number; notificacionEmail?: boolean; notificacionSonido?: boolean };

  await pool.execute(
    `UPDATE alertas_config SET
       umbral_alerta       = COALESCE(?, umbral_alerta),
       umbral_agotado      = COALESCE(?, umbral_agotado),
       notificacion_email  = COALESCE(?, notificacion_email),
       notificacion_sonido = COALESCE(?, notificacion_sonido)
     WHERE producto_id = ?`,
    [
      body.umbralAlerta  != null ? Number(body.umbralAlerta)  : null,
      body.umbralAgotado != null ? Number(body.umbralAgotado) : null,
      body.notificacionEmail  != null ? (body.notificacionEmail  ? 1 : 0) : null,
      body.notificacionSonido != null ? (body.notificacionSonido ? 1 : 0) : null,
      productoId,
    ],
  );

  const [rows] = await pool.execute<RowDataPacket[]>(`${ALERTA_SELECT} WHERE producto_id = ?`, [productoId]);
  const row = (rows as RowDataPacket[])[0];
  if (!row) { res.status(404).json({ message: 'Configuración no encontrada' }); return; }
  await addAudit(req.user?.operatorId ?? '?', 'UPDATE_ALERTA_CONFIG', `config/alertas/${productoId}`, req.ip ?? '', 'exitoso');
  res.json(mapAlerta(row));
});

export default router;
