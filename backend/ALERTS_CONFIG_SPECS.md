# Especificaciones: Alertas por Producto

## Objetivo

Implementar sistema de alertas **independiente por producto** para configurar umbrales y notificaciones de manera granular.

---

## 1. Estructura de Base de Datos

### Tabla `configuraciones_alerta`
```sql
CREATE TABLE configuraciones_alerta (
  id SERIAL PRIMARY KEY,
  producto_id INTEGER NOT NULL,
  umbral_alerta INTEGER DEFAULT 20,
  umbral_agotado INTEGER DEFAULT 5,
  notificacion_email BOOLEAN DEFAULT false,
  notificacion_sonido BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE,
  UNIQUE(producto_id)
);
```

Ejemplo de datos:
```json
{
  "id": 1,
  "producto_id": 123,
  "umbral_alerta": 20,
  "umbral_agotado": 5,
  "notificacion_email": false,
  "notificacion_sonido": true
}
```

---

## 2. Endpoints Requeridos

### GET `/api/config/alertas`
Obtener todas las configuraciones de alertas del usuario
```json
// Response:
[
  {
    "producto_id": 123,
    "umbral_alerta": 20,
    "umbral_agotado": 5,
    "notificacion_email": false,
    "notificacion_sonido": true
  },
  ...
]
```

### GET `/api/config/alertas/:productoId`
Obtener configuración de alerta para un producto específico
```json
// Response:
{
  "producto_id": 123,
  "umbral_alerta": 20,
  "umbral_agotado": 5,
  "notificacion_email": false,
  "notificacion_sonido": true
}
```

### PUT `/api/config/alertas/:productoId`
Actualizar configuración de alertas para un producto
```json
// Request:
{
  "umbral_alerta": 25,
  "umbral_agotado": 8,
  "notificacion_email": true,
  "notificacion_sonido": true
}

// Response: 200 OK
{
  "success": true,
  "message": "Configuración actualizada",
  "data": { ...configuración actualizada... }
}
```

### POST `/api/config/alertas/:productoId`
Crear configuración de alertas para un producto (si no existe)
```json
// Request:
{
  "umbral_alerta": 20,
  "umbral_agotado": 5,
  "notificacion_email": false,
  "notificacion_sonido": true
}

// Response: 201 Created
```

### DELETE `/api/config/alertas/:productoId`
Eliminar configuración de alertas (restaurar valores por defecto)
```
// Response: 200 OK
```

---

## 3. Tipos TypeScript

```typescript
// types/alerts.ts
export interface ConfiguracionAlerta {
  productoId: string;
  umbralAlerta: number;
  umbralAgotado: number;
  notificacionEmail: boolean;
  notificacionSonido: boolean;
}

export interface AlertaRequest {
  umbral_alerta: number;
  umbral_agotado: number;
  notificacion_email: boolean;
  notificacion_sonido: boolean;
}
```

---

## 4. Servicio Backend (Node.js/Express)

```typescript
// services/alertService.ts
import { db } from '../db';

export async function getAlertasConfig(usuarioId: string) {
  return db.query(
    `SELECT ca.* FROM configuraciones_alerta ca
     JOIN productos p ON p.id = ca.producto_id
     WHERE p.usuario_id = $1`,
    [usuarioId]
  );
}

export async function getAlertaConfigProducto(productoId: string, usuarioId: string) {
  return db.queryOne(
    `SELECT ca.* FROM configuraciones_alerta ca
     JOIN productos p ON p.id = ca.producto_id
     WHERE ca.producto_id = $1 AND p.usuario_id = $2`,
    [productoId, usuarioId]
  );
}

export async function updateAlertaConfig(
  productoId: string,
  config: AlertaRequest,
  usuarioId: string
) {
  const result = await db.query(
    `UPDATE configuraciones_alerta SET
      umbral_alerta = $1,
      umbral_agotado = $2,
      notificacion_email = $3,
      notificacion_sonido = $4,
      updated_at = CURRENT_TIMESTAMP
     WHERE producto_id = $5 AND producto_id IN (
       SELECT id FROM productos WHERE usuario_id = $6
     )
     RETURNING *`,
    [config.umbral_alerta, config.umbral_agotado, config.notificacion_email, config.notificacion_sonido, productoId, usuarioId]
  );
  return result.rows[0];
}

export async function createAlertaConfig(
  productoId: string,
  config: AlertaRequest,
  usuarioId: string
) {
  const result = await db.query(
    `INSERT INTO configuraciones_alerta (producto_id, umbral_alerta, umbral_agotado, notificacion_email, notificacion_sonido)
     SELECT $1, $2, $3, $4, $5
     WHERE $1 IN (SELECT id FROM productos WHERE usuario_id = $6)
     RETURNING *`,
    [productoId, config.umbral_alerta, config.umbral_agotado, config.notificacion_email, config.notificacion_sonido, usuarioId]
  );
  return result.rows[0];
}
```

---

## 5. Rutas Backend

```typescript
// routes/alerts.ts
import express from 'express';
import { authMiddleware } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import * as alertService from '../services/alertService';
import { z } from 'zod';

const router = express.Router();

// Validación
const alertConfigSchema = z.object({
  umbral_alerta: z.number().min(0).max(1000),
  umbral_agotado: z.number().min(0).max(1000),
  notificacion_email: z.boolean(),
  notificacion_sonido: z.boolean(),
});

// GET todas las alertas del usuario
router.get('/', authMiddleware, async (req, res) => {
  try {
    const config = await alertService.getAlertasConfig(req.user.id);
    res.json(config);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener configuraciones' });
  }
});

// GET alerta de un producto
router.get('/:productoId', authMiddleware, async (req, res) => {
  try {
    const config = await alertService.getAlertaConfigProducto(req.params.productoId, req.user.id);
    if (!config) {
      return res.status(404).json({ error: 'Configuración no encontrada' });
    }
    res.json(config);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener configuración' });
  }
});

// PUT actualizar alerta
router.put('/:productoId', authMiddleware, validateRequest(alertConfigSchema), async (req, res) => {
  try {
    const config = await alertService.updateAlertaConfig(
      req.params.productoId,
      req.body,
      req.user.id
    );
    if (!config) {
      return res.status(403).json({ error: 'No tienes permisos para actualizar esta configuración' });
    }
    res.json({ success: true, data: config });
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar configuración' });
  }
});

// POST crear alerta
router.post('/:productoId', authMiddleware, validateRequest(alertConfigSchema), async (req, res) => {
  try {
    const config = await alertService.createAlertaConfig(
      req.params.productoId,
      req.body,
      req.user.id
    );
    res.status(201).json(config);
  } catch (error) {
    res.status(500).json({ error: 'Error al crear configuración' });
  }
});

export default router;
```

---

## 6. Integración en App.ts

```typescript
import alertRoutes from './routes/alerts';

app.use('/api/config/alertas', alertRoutes);
```

---

## 7. Valores por Defecto

Si un producto no tiene configuración personalizada, usar:
- Umbral alerta: 20
- Umbral agotado: 5
- Notificación email: false
- Notificación sonido: true

---

## 8. Sistema de Monitoreo

Cuando el stock de un producto cambia:
1. Comparar con `umbral_alerta` → Si está por debajo, enviar alerta
2. Comparar con `umbral_agotado` → Si está por debajo, enviar alerta crítica
3. Si `notificacion_sonido` está habilitado → Reproducir sonido en frontend
4. Si `notificacion_email` está habilitado → Enviar email al usuario

---

## 9. Seguridad

- [ ] Verificar que el usuario es propietario del producto antes de actualizar alertas
- [ ] Rate limit en PUT `/api/config/alertas/:productoId` (10 cambios/min)
- [ ] Validar rangos de umbrales (0-1000)
- [ ] Sanitizar entrada

---

## 10. Testing

```typescript
// test/alerts.test.ts
describe('Alert Configuration', () => {
  it('should get all alert configs for user', async () => {
    const res = await request(app)
      .get('/api/config/alertas')
      .set('Authorization', `Bearer ${token}`);
    
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('should update alert config', async () => {
    const res = await request(app)
      .put('/api/config/alertas/123')
      .set('Authorization', `Bearer ${token}`)
      .send({
        umbral_alerta: 30,
        umbral_agotado: 10,
        notificacion_email: true,
        notificacion_sonido: false
      });
    
    expect(res.status).toBe(200);
    expect(res.body.data.umbral_alerta).toBe(30);
  });
});
```

---

## 11. Próximas Etapas

1. [ ] Crear tabla en BD
2. [ ] Implementar servicio de alertas
3. [ ] Crear rutas de API
4. [ ] Conectar con middleware de autenticación
5. [ ] Agregar validación de entrada
6. [ ] Implementar lógica de notificaciones (email/sonido)
7. [ ] Testing completo
8. [ ] Documentación Swagger
