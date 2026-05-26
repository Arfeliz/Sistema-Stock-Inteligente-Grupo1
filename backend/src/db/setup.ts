import mysql from 'mysql2/promise';
import type { RowDataPacket } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import pool from './index';
import { genId } from './utils';

// ── Table definitions ─────────────────────────────────────────────────────────
const TABLES: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id            VARCHAR(36)  NOT NULL,
    operator_id   VARCHAR(50)  NOT NULL,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL,
    role          ENUM('admin','operator','viewer') NOT NULL DEFAULT 'operator',
    permissions   JSON         NOT NULL,
    zona          VARCHAR(50)  NOT NULL DEFAULT 'Sin asignar',
    estado        ENUM('activo','inactivo') NOT NULL DEFAULT 'activo',
    password_hash VARCHAR(255) NOT NULL,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_operator_id (operator_id),
    UNIQUE KEY uq_users_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS productos (
    id           VARCHAR(36)  NOT NULL,
    nombre       VARCHAR(150) NOT NULL,
    codigo       VARCHAR(50)  NOT NULL,
    categoria    VARCHAR(100) NOT NULL,
    stock_minimo INT UNSIGNED NOT NULL DEFAULT 0,
    unidad       VARCHAR(20)  NOT NULL,
    created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_productos_nombre (nombre),
    UNIQUE KEY uq_productos_codigo (codigo)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS estantes (
    codigo_ubicacion VARCHAR(50)  NOT NULL,
    producto_nombre  VARCHAR(150) NOT NULL DEFAULT '(vacío)',
    nivel            VARCHAR(50)  NOT NULL,
    stock            INT UNSIGNED NOT NULL DEFAULT 0,
    estado           ENUM('NORMAL','ALERTA','AGOTADO') NOT NULL DEFAULT 'AGOTADO',
    updated_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (codigo_ubicacion)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS alertas_config (
    producto_id         VARCHAR(36)  NOT NULL,
    umbral_alerta       INT UNSIGNED NOT NULL DEFAULT 0,
    umbral_agotado      INT UNSIGNED NOT NULL DEFAULT 0,
    notificacion_email  TINYINT(1)   NOT NULL DEFAULT 0,
    notificacion_sonido TINYINT(1)   NOT NULL DEFAULT 1,
    PRIMARY KEY (producto_id),
    CONSTRAINT fk_alertas_producto FOREIGN KEY (producto_id)
      REFERENCES productos(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS audit_log (
    id        VARCHAR(36)  NOT NULL,
    timestamp TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario   VARCHAR(50)  NOT NULL,
    accion    VARCHAR(100) NOT NULL,
    recurso   VARCHAR(200) NOT NULL,
    ip        VARCHAR(45)  NOT NULL,
    resultado ENUM('exitoso','fallido') NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_al_timestamp (timestamp),
    INDEX idx_al_usuario   (usuario)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS historial (
    id              VARCHAR(36)  NOT NULL,
    timestamp       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    tipo            ENUM('entrada','salida','ajuste') NOT NULL,
    producto_id     VARCHAR(36)  NOT NULL,
    producto_nombre VARCHAR(150) NOT NULL,
    cantidad        INT          NOT NULL,
    ubicacion       VARCHAR(50)  NOT NULL,
    operador        VARCHAR(50)  NOT NULL,
    nota            TEXT,
    PRIMARY KEY (id),
    INDEX idx_hist_timestamp (timestamp),
    INDEX idx_hist_producto  (producto_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

// ── Seed data ─────────────────────────────────────────────────────────────────
interface SeedProducto {
  id: string; nombre: string; codigo: string;
  categoria: string; stockMinimo: number; unidad: string;
}

const SEED_PRODUCTOS: SeedProducto[] = [
  { id: genId(), nombre: 'Tornillo M6x30',      codigo: 'TRN-M6-030',   categoria: 'Ferretería',  stockMinimo: 100, unidad: 'pcs'   },
  { id: genId(), nombre: 'Tuerca M6',           codigo: 'TRC-M6-STD',   categoria: 'Ferretería',  stockMinimo: 50,  unidad: 'pcs'   },
  { id: genId(), nombre: 'Arandela plana 6mm',  codigo: 'ARD-6-PLN',    categoria: 'Ferretería',  stockMinimo: 200, unidad: 'pcs'   },
  { id: genId(), nombre: 'Perno hexagonal M10', codigo: 'PRN-M10-HEX',  categoria: 'Ferretería',  stockMinimo: 100, unidad: 'pcs'   },
  { id: genId(), nombre: 'Tuerca autoblocante', codigo: 'TRC-AUTO-STD', categoria: 'Ferretería',  stockMinimo: 50,  unidad: 'pcs'   },
  { id: genId(), nombre: 'Fusible 5A',          codigo: 'FUS-005-STD',  categoria: 'Electrónica', stockMinimo: 50,  unidad: 'pcs'   },
  { id: genId(), nombre: 'Cable UTP Cat6',      codigo: 'CAB-UTP-C6',   categoria: 'Electrónica', stockMinimo: 20,  unidad: 'm'     },
  { id: genId(), nombre: 'Conector RJ45',       codigo: 'CON-RJ45',     categoria: 'Electrónica', stockMinimo: 100, unidad: 'pcs'   },
  { id: genId(), nombre: 'Limpiador contactos', codigo: 'LMP-CON-STD',  categoria: 'Electrónica', stockMinimo: 15,  unidad: 'pcs'   },
  { id: genId(), nombre: 'Cinta aislante 20m',  codigo: 'CNT-AIS-20M',  categoria: 'Electrónica', stockMinimo: 20,  unidad: 'rollo' },
  { id: genId(), nombre: 'Brida plástica 30cm', codigo: 'BRD-PLS-30',   categoria: 'Electrónica', stockMinimo: 30,  unidad: 'pcs'   },
  { id: genId(), nombre: 'Espiral protector',   codigo: 'ESP-PRO-STD',  categoria: 'Electrónica', stockMinimo: 10,  unidad: 'm'     },
  { id: genId(), nombre: 'Aceite ISO 46',       codigo: 'ACE-ISO-046',  categoria: 'Lubricantes', stockMinimo: 10,  unidad: 'L'     },
  { id: genId(), nombre: 'Grasa multiusos',     codigo: 'GRA-MUL-STD',  categoria: 'Lubricantes', stockMinimo: 20,  unidad: 'kg'    },
  { id: genId(), nombre: 'Guante dieléctrico',  codigo: 'GTE-DIE-STD',  categoria: 'Seguridad',   stockMinimo: 10,  unidad: 'par'   },
  { id: genId(), nombre: 'Casco seguridad ABS', codigo: 'CSC-ABS-STD',  categoria: 'Seguridad',   stockMinimo: 5,   unidad: 'pcs'   },
];

// Map product name → id (for historial seed)
const prodByName = Object.fromEntries(SEED_PRODUCTOS.map(p => [p.nombre, p.id]));

async function seed(): Promise<void> {
  const adminHash = await bcrypt.hash('admin123', 10);
  const opHash    = await bcrypt.hash('op1234',   10);

  // ── Users ──
  const users = [
    { id: genId(), operatorId: 'admin',  name: 'Administrador Sistema', email: 'admin@empresa.com',           role: 'admin',    perms: ['productos','estantes','alertas','usuarios','reportes','configuracion'], zona: 'Todas',  estado: 'activo',   hash: adminHash },
    { id: genId(), operatorId: 'OP-001', name: 'Juan García',           email: 'juan.garcia@empresa.com',     role: 'operator', perms: ['productos','estantes','alertas'],                                        zona: 'Zona A', estado: 'activo',   hash: opHash    },
    { id: genId(), operatorId: 'OP-002', name: 'María López',           email: 'maria.lopez@empresa.com',     role: 'operator', perms: ['productos','estantes'],                                                  zona: 'Zona B', estado: 'activo',   hash: opHash    },
    { id: genId(), operatorId: 'OP-003', name: 'Carlos Martínez',       email: 'carlos.martinez@empresa.com', role: 'viewer',   perms: ['productos'],                                                            zona: 'Zona A', estado: 'activo',   hash: opHash    },
    { id: genId(), operatorId: 'OP-004', name: 'Ana Rodríguez',         email: 'ana.rodriguez@empresa.com',   role: 'operator', perms: ['productos','estantes','alertas'],                                        zona: 'Zona C', estado: 'inactivo', hash: opHash    },
    { id: genId(), operatorId: 'OP-005', name: 'Pedro Sánchez',         email: 'pedro.sanchez@empresa.com',   role: 'viewer',   perms: ['productos','reportes'],                                                 zona: 'Zona B', estado: 'activo',   hash: opHash    },
  ];
  for (const u of users) {
    await pool.execute(
      'INSERT INTO users (id, operator_id, name, email, role, permissions, zona, estado, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [u.id, u.operatorId, u.name, u.email, u.role, JSON.stringify(u.perms), u.zona, u.estado, u.hash],
    );
  }

  // ── Productos + alertas_config ──
  for (const p of SEED_PRODUCTOS) {
    await pool.execute(
      'INSERT INTO productos (id, nombre, codigo, categoria, stock_minimo, unidad) VALUES (?, ?, ?, ?, ?, ?)',
      [p.id, p.nombre, p.codigo, p.categoria, p.stockMinimo, p.unidad],
    );
    await pool.execute(
      'INSERT INTO alertas_config (producto_id, umbral_alerta, umbral_agotado) VALUES (?, ?, ?)',
      [p.id, p.stockMinimo, Math.floor(p.stockMinimo * 0.2)],
    );
  }

  // ── Estantes ──
  const estantes = [
    { cod: 'EST-ZA-M01-N3', prod: 'Tornillo M6x30',      nivel: 'Nivel 3', stock: 320, estado: 'NORMAL'  },
    { cod: 'EST-ZA-M01-N2', prod: 'Tuerca M6',           nivel: 'Nivel 2', stock: 38,  estado: 'ALERTA'  },
    { cod: 'EST-ZA-M01-N1', prod: 'Arandela plana 6mm',  nivel: 'Nivel 1', stock: 512, estado: 'NORMAL'  },
    { cod: 'EST-ZA-M02-N3', prod: 'Fusible 5A',          nivel: 'Nivel 3', stock: 85,  estado: 'NORMAL'  },
    { cod: 'EST-ZA-M02-N2', prod: 'Cable UTP Cat6',      nivel: 'Nivel 2', stock: 4,   estado: 'AGOTADO' },
    { cod: 'EST-ZA-M02-N1', prod: 'Conector RJ45',       nivel: 'Nivel 1', stock: 200, estado: 'NORMAL'  },
    { cod: 'EST-ZB-M01-N3', prod: 'Aceite ISO 46',       nivel: 'Nivel 3', stock: 2,   estado: 'AGOTADO' },
    { cod: 'EST-ZB-M01-N2', prod: 'Grasa multiusos',     nivel: 'Nivel 2', stock: 14,  estado: 'ALERTA'  },
    { cod: 'EST-ZB-M01-N1', prod: 'Guante dieléctrico',  nivel: 'Nivel 1', stock: 22,  estado: 'NORMAL'  },
    { cod: 'EST-ZB-M02-N3', prod: 'Casco seguridad ABS', nivel: 'Nivel 3', stock: 8,   estado: 'NORMAL'  },
    { cod: 'EST-ZB-M02-N2', prod: 'Limpiador contactos', nivel: 'Nivel 2', stock: 6,   estado: 'ALERTA'  },
    { cod: 'EST-ZB-M02-N1', prod: 'Cinta aislante 20m',  nivel: 'Nivel 1', stock: 45,  estado: 'NORMAL'  },
    { cod: 'EST-ZC-M01-N3', prod: 'Perno hexagonal M10', nivel: 'Nivel 3', stock: 150, estado: 'NORMAL'  },
    { cod: 'EST-ZC-M01-N2', prod: 'Tuerca autoblocante', nivel: 'Nivel 2', stock: 25,  estado: 'ALERTA'  },
    { cod: 'EST-ZC-M01-N1', prod: 'Espiral protector',   nivel: 'Nivel 1', stock: 5,   estado: 'AGOTADO' },
    { cod: 'EST-ZC-M02-N3', prod: 'Brida plástica 30cm', nivel: 'Nivel 3', stock: 90,  estado: 'NORMAL'  },
  ];
  for (const e of estantes) {
    await pool.execute(
      'INSERT INTO estantes (codigo_ubicacion, producto_nombre, nivel, stock, estado) VALUES (?, ?, ?, ?, ?)',
      [e.cod, e.prod, e.nivel, e.stock, e.estado],
    );
  }

  // ── Audit log ──
  const audits = [
    { usuario: 'admin',  accion: 'LOGIN',           recurso: 'auth',      ip: '192.168.1.100', resultado: 'exitoso' },
    { usuario: 'OP-001', accion: 'UPDATE_ESTANTE',  recurso: 'estantes',  ip: '192.168.1.101', resultado: 'exitoso' },
    { usuario: 'OP-002', accion: 'CREATE_PRODUCTO', recurso: 'productos', ip: '192.168.1.102', resultado: 'exitoso' },
    { usuario: 'OP-003', accion: 'LOGIN',           recurso: 'auth',      ip: '192.168.1.103', resultado: 'fallido' },
    { usuario: 'admin',  accion: 'DELETE_USER',     recurso: 'users',     ip: '192.168.1.100', resultado: 'exitoso' },
  ];
  for (const a of audits) {
    await pool.execute(
      'INSERT INTO audit_log (id, usuario, accion, recurso, ip, resultado) VALUES (?, ?, ?, ?, ?, ?)',
      [genId(), a.usuario, a.accion, a.recurso, a.ip, a.resultado],
    );
  }

  // ── Historial ──
  const hist = [
    { tipo: 'entrada', prodNombre: 'Tornillo M6x30',      cantidad: 200,  ubicacion: 'EST-ZA-M01-N3', operador: 'OP-001' },
    { tipo: 'salida',  prodNombre: 'Cable UTP Cat6',      cantidad: 20,   ubicacion: 'EST-ZA-M02-N2', operador: 'OP-001' },
    { tipo: 'ajuste',  prodNombre: 'Aceite ISO 46',       cantidad: -3,   ubicacion: 'EST-ZB-M01-N3', operador: 'admin',  nota: 'Ajuste por merma' },
    { tipo: 'entrada', prodNombre: 'Conector RJ45',       cantidad: 100,  ubicacion: 'EST-ZA-M02-N1', operador: 'OP-002' },
    { tipo: 'salida',  prodNombre: 'Grasa multiusos',     cantidad: 5,    ubicacion: 'EST-ZB-M01-N2', operador: 'OP-002' },
    { tipo: 'entrada', prodNombre: 'Arandela plana 6mm',  cantidad: 500,  ubicacion: 'EST-ZA-M01-N1', operador: 'OP-001' },
  ];
  for (const h of hist) {
    const pid = prodByName[h.prodNombre] ?? genId();
    await pool.execute(
      'INSERT INTO historial (id, tipo, producto_id, producto_nombre, cantidad, ubicacion, operador, nota) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [genId(), h.tipo, pid, h.prodNombre, h.cantidad, h.ubicacion, h.operador, (h as { nota?: string }).nota ?? null],
    );
  }
}

// ── Public entry point ────────────────────────────────────────────────────────
export async function setupDatabase(): Promise<void> {
  const dbName = process.env.DB_NAME || 'wms_db';

  // Ensure the database exists (connect without selecting a DB first)
  const tempConn = await mysql.createConnection({
    host:     process.env.DB_HOST     || 'localhost',
    port:     Number(process.env.DB_PORT || 3306),
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || '',
  });
  await tempConn.execute(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await tempConn.end();

  // Create tables
  for (const sql of TABLES) {
    await pool.execute(sql);
  }
  console.log('  ✅ Schema listo');

  // Seed only if the users table is empty
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM users');
  if (Number((rows as RowDataPacket[])[0].cnt) > 0) {
    console.log('  ↳ Datos existentes – se omite el seed');
    return;
  }

  console.log('  🌱 Insertando datos iniciales...');
  await seed();
  console.log('  ✅ Seed completo  (admin / admin123)');
}
