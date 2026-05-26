import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2/promise';
import pool from '../db/index';
import { parsePermissions } from '../db/utils';
import type { User } from '../types/index';

export interface AuthRequest extends Request {
  user?: Omit<User, 'passwordHash'>;
}

export function authenticate(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Token requerido' });
    return;
  }

  const token = authHeader.slice(7);
  let decoded: { id: string };
  try {
    const secret = process.env.JWT_SECRET ?? 'wms_secret';
    decoded = jwt.verify(token, secret) as { id: string };
  } catch {
    res.status(401).json({ message: 'Token inválido o expirado' });
    return;
  }

  pool
    .execute<RowDataPacket[]>(
      `SELECT id, operator_id AS operatorId, name, email, role, permissions,
              zona, estado, created_at AS createdAt
       FROM users WHERE id = ?`,
      [decoded.id],
    )
    .then(([rows]) => {
      const row = (rows as RowDataPacket[])[0];
      if (!row) {
        res.status(401).json({ message: 'Usuario no encontrado' });
        return;
      }
      req.user = {
        id:          row.id as string,
        operatorId:  row.operatorId as string,
        name:        row.name as string,
        email:       row.email as string,
        role:        row.role as User['role'],
        permissions: parsePermissions(row.permissions),
        zona:        row.zona as string,
        estado:      row.estado as User['estado'],
        createdAt:   row.createdAt as string,
      };
      next();
    })
    .catch(next);
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ message: 'Acceso restringido a administradores' });
    return;
  }
  next();
}
