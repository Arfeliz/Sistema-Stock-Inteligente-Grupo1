import { Router } from 'express';
import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2/promise';
import pool from '../db/index';
import { addAudit } from '../db/audit';
import { genId, parsePermissions } from '../db/utils';
import { authenticate } from '../middleware/auth';
import type { AuthRequest } from '../middleware/auth';

const router = Router();

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  const { operatorId, password } = req.body as { operatorId?: string; password?: string };
  if (!operatorId || !password) {
    res.status(400).json({ message: 'operatorId y password son requeridos' });
    return;
  }
  const ip = req.ip ?? 'unknown';

  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, operator_id AS operatorId, password_hash AS passwordHash, estado FROM users WHERE operator_id = ?',
    [operatorId],
  );
  const user = (rows as RowDataPacket[])[0];

  if (!user || !(await bcrypt.compare(password, user.passwordHash as string))) {
    await addAudit(operatorId, 'LOGIN', 'auth', ip, 'fallido');
    res.status(401).json({ message: 'Credenciales inválidas' });
    return;
  }
  if (user.estado === 'inactivo') {
    res.status(403).json({ message: 'Cuenta desactivada. Contacte al administrador.' });
    return;
  }

  const secret = process.env.JWT_SECRET ?? 'wms_secret';
  const expiresIn = (process.env.JWT_EXPIRES_IN ?? '8h') as jwt.SignOptions['expiresIn'];
  const token = jwt.sign({ id: user.id }, secret, { expiresIn });

  const [profileRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, operator_id AS operatorId, name, email, role, permissions,
            zona, estado, created_at AS createdAt
     FROM users WHERE id = ?`,
    [user.id],
  );
  const profile = (profileRows as RowDataPacket[])[0];
  profile.permissions = parsePermissions(profile.permissions);

  await addAudit(operatorId, 'LOGIN', 'auth', ip, 'exitoso');
  res.json({ token, user: profile });
});

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response): Promise<void> => {
  const { operatorId, name, email, password } = req.body as {
    operatorId?: string; name?: string; email?: string; password?: string;
  };

  if (!operatorId || !name || !email || !password) {
    res.status(400).json({ message: 'Todos los campos son requeridos' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ message: 'La contraseña debe tener al menos 6 caracteres' });
    return;
  }

  const [existing] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM users WHERE operator_id = ? OR email = ?',
    [operatorId, email],
  );
  if ((existing as RowDataPacket[]).length > 0) {
    res.status(409).json({ message: 'El ID de operador o email ya está en uso' });
    return;
  }

  const id = genId();
  const passwordHash = await bcrypt.hash(password, 10);
  const permissions = JSON.stringify(['productos', 'estantes']);
  await pool.execute(
    `INSERT INTO users (id, operator_id, name, email, role, permissions, zona, estado, password_hash)
     VALUES (?, ?, ?, ?, 'operator', ?, 'Sin asignar', 'activo', ?)`,
    [id, operatorId, name, email, permissions, passwordHash],
  );

  const secret = process.env.JWT_SECRET ?? 'wms_secret';
  const expiresIn = (process.env.JWT_EXPIRES_IN ?? '8h') as jwt.SignOptions['expiresIn'];
  const token = jwt.sign({ id }, secret, { expiresIn });

  await addAudit(operatorId, 'REGISTER', 'auth', req.ip ?? 'unknown', 'exitoso');
  res.status(201).json({
    token,
    user: { id, operatorId, name, email, role: 'operator', permissions: ['productos', 'estantes'], zona: 'Sin asignar', estado: 'activo' },
  });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', (_req: Request, res: Response): void => {
  // Always return success to avoid user enumeration
  res.json({ message: 'Si el email está registrado, recibirás las instrucciones en breve.' });
});

// POST /api/auth/logout (just client-side token drop; audit it server-side)
router.post('/logout', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  await addAudit(req.user?.operatorId ?? 'unknown', 'LOGOUT', 'auth', req.ip ?? 'unknown', 'exitoso');
  res.status(204).send();
});

// GET /api/auth/me
router.get('/me', authenticate, (req: AuthRequest, res: Response): void => {
  res.json(req.user);
});

export default router;
