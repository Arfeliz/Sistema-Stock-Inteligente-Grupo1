-- ============================================================
--  WMS Intelligent – Setup completo (Schema + Seed)
--  Ejecutar en MySQL Workbench o: mysql -u root < setup.sql
-- ============================================================

-- ── Fix autenticación MySQL 8 (ejecutar si hay ER_ACCESS_DENIED) ─────────────
-- ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY '';
-- FLUSH PRIVILEGES;

-- ── Base de datos ────────────────────────────────────────────────────────────
CREATE DATABASE IF NOT EXISTS wms_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE wms_db;

-- ── Tablas ───────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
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
  UNIQUE KEY uq_users_email       (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS productos (
  id           VARCHAR(36)  NOT NULL,
  nombre       VARCHAR(150) NOT NULL,
  codigo       VARCHAR(50)  NOT NULL,
  categoria    VARCHAR(100) NOT NULL,
  stock_minimo INT UNSIGNED NOT NULL DEFAULT 0,
  unidad       VARCHAR(20)  NOT NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_productos_nombre  (nombre),
  UNIQUE KEY uq_productos_codigo  (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS estantes (
  codigo_ubicacion VARCHAR(50)  NOT NULL,
  producto_nombre  VARCHAR(150) NOT NULL DEFAULT '(vacío)',
  nivel            VARCHAR(50)  NOT NULL,
  stock            INT UNSIGNED NOT NULL DEFAULT 0,
  estado           ENUM('NORMAL','ALERTA','AGOTADO') NOT NULL DEFAULT 'AGOTADO',
  updated_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (codigo_ubicacion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS alertas_config (
  producto_id         VARCHAR(36)  NOT NULL,
  umbral_alerta       INT UNSIGNED NOT NULL DEFAULT 0,
  umbral_agotado      INT UNSIGNED NOT NULL DEFAULT 0,
  notificacion_email  TINYINT(1)   NOT NULL DEFAULT 0,
  notificacion_sonido TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (producto_id),
  CONSTRAINT fk_alertas_producto FOREIGN KEY (producto_id)
    REFERENCES productos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS audit_log (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS historial (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Seed: IDs de usuarios ─────────────────────────────────────────────────────
SET @u_admin = UUID();
SET @u_op1   = UUID();
SET @u_op2   = UUID();
SET @u_op3   = UUID();
SET @u_op4   = UUID();
SET @u_op5   = UUID();

-- ── Seed: Usuarios ───────────────────────────────────────────────────────────
--   admin   → contraseña: admin123
--   OP-001 … OP-005 → contraseña: op1234
INSERT INTO users (id, operator_id, name, email, role, permissions, zona, estado, password_hash) VALUES
(@u_admin, 'admin',  'Administrador Sistema', 'admin@empresa.com',           'admin',    '["productos","estantes","alertas","usuarios","reportes","configuracion"]', 'Todas',  'activo',   '$2a$10$7Ej/oM3gniipjxWVUAEVHOWtN/DbV9lXF80bADadddL.ZiULfLTvu'),
(@u_op1,   'OP-001', 'Juan García',           'juan.garcia@empresa.com',     'operator', '["productos","estantes","alertas"]',                                        'Zona A', 'activo',   '$2a$10$8Q3PUIa1LjnnxzcMCDzXyOooJFHu5GeM01tOoQ/r/AJvNiDoQsSxm'),
(@u_op2,   'OP-002', 'María López',           'maria.lopez@empresa.com',     'operator', '["productos","estantes"]',                                                  'Zona B', 'activo',   '$2a$10$8Q3PUIa1LjnnxzcMCDzXyOooJFHu5GeM01tOoQ/r/AJvNiDoQsSxm'),
(@u_op3,   'OP-003', 'Carlos Martínez',       'carlos.martinez@empresa.com', 'viewer',   '["productos"]',                                                             'Zona A', 'activo',   '$2a$10$8Q3PUIa1LjnnxzcMCDzXyOooJFHu5GeM01tOoQ/r/AJvNiDoQsSxm'),
(@u_op4,   'OP-004', 'Ana Rodríguez',         'ana.rodriguez@empresa.com',   'operator', '["productos","estantes","alertas"]',                                        'Zona C', 'inactivo', '$2a$10$8Q3PUIa1LjnnxzcMCDzXyOooJFHu5GeM01tOoQ/r/AJvNiDoQsSxm'),
(@u_op5,   'OP-005', 'Pedro Sánchez',         'pedro.sanchez@empresa.com',   'viewer',   '["productos","reportes"]',                                                  'Zona B', 'activo',   '$2a$10$8Q3PUIa1LjnnxzcMCDzXyOooJFHu5GeM01tOoQ/r/AJvNiDoQsSxm');

-- ── Seed: IDs de productos ────────────────────────────────────────────────────
SET @p01 = UUID(); SET @p02 = UUID(); SET @p03 = UUID(); SET @p04 = UUID();
SET @p05 = UUID(); SET @p06 = UUID(); SET @p07 = UUID(); SET @p08 = UUID();
SET @p09 = UUID(); SET @p10 = UUID(); SET @p11 = UUID(); SET @p12 = UUID();
SET @p13 = UUID(); SET @p14 = UUID(); SET @p15 = UUID(); SET @p16 = UUID();

-- ── Seed: Productos ───────────────────────────────────────────────────────────
INSERT INTO productos (id, nombre, codigo, categoria, stock_minimo, unidad) VALUES
(@p01, 'Tornillo M6x30',      'TRN-M6-030',   'Ferretería',  100, 'pcs'),
(@p02, 'Tuerca M6',           'TRC-M6-STD',   'Ferretería',   50, 'pcs'),
(@p03, 'Arandela plana 6mm',  'ARD-6-PLN',    'Ferretería',  200, 'pcs'),
(@p04, 'Perno hexagonal M10', 'PRN-M10-HEX',  'Ferretería',  100, 'pcs'),
(@p05, 'Tuerca autoblocante', 'TRC-AUTO-STD', 'Ferretería',   50, 'pcs'),
(@p06, 'Fusible 5A',          'FUS-005-STD',  'Electrónica',  50, 'pcs'),
(@p07, 'Cable UTP Cat6',      'CAB-UTP-C6',   'Electrónica',  20, 'm'),
(@p08, 'Conector RJ45',       'CON-RJ45',     'Electrónica', 100, 'pcs'),
(@p09, 'Limpiador contactos', 'LMP-CON-STD',  'Electrónica',  15, 'pcs'),
(@p10, 'Cinta aislante 20m',  'CNT-AIS-20M',  'Electrónica',  20, 'rollo'),
(@p11, 'Brida plástica 30cm', 'BRD-PLS-30',   'Electrónica',  30, 'pcs'),
(@p12, 'Espiral protector',   'ESP-PRO-STD',  'Electrónica',  10, 'm'),
(@p13, 'Aceite ISO 46',       'ACE-ISO-046',  'Lubricantes',  10, 'L'),
(@p14, 'Grasa multiusos',     'GRA-MUL-STD',  'Lubricantes',  20, 'kg'),
(@p15, 'Guante dieléctrico',  'GTE-DIE-STD',  'Seguridad',    10, 'par'),
(@p16, 'Casco seguridad ABS', 'CSC-ABS-STD',  'Seguridad',     5, 'pcs');

-- ── Seed: Alertas config (umbral_alerta = stock_minimo, umbral_agotado = 20%) ─
INSERT INTO alertas_config (producto_id, umbral_alerta, umbral_agotado, notificacion_email, notificacion_sonido) VALUES
(@p01, 100,  20, 0, 1),
(@p02,  50,  10, 0, 1),
(@p03, 200,  40, 0, 1),
(@p04, 100,  20, 0, 1),
(@p05,  50,  10, 0, 1),
(@p06,  50,  10, 0, 1),
(@p07,  20,   4, 0, 1),
(@p08, 100,  20, 0, 1),
(@p09,  15,   3, 0, 1),
(@p10,  20,   4, 0, 1),
(@p11,  30,   6, 0, 1),
(@p12,  10,   2, 0, 1),
(@p13,  10,   2, 0, 1),
(@p14,  20,   4, 0, 1),
(@p15,  10,   2, 0, 1),
(@p16,   5,   1, 0, 1);

-- ── Seed: Estantes ────────────────────────────────────────────────────────────
INSERT INTO estantes (codigo_ubicacion, producto_nombre, nivel, stock, estado) VALUES
('EST-ZA-M01-N3', 'Tornillo M6x30',      'Nivel 3', 320, 'NORMAL'),
('EST-ZA-M01-N2', 'Tuerca M6',           'Nivel 2',  38, 'ALERTA'),
('EST-ZA-M01-N1', 'Arandela plana 6mm',  'Nivel 1', 512, 'NORMAL'),
('EST-ZA-M02-N3', 'Fusible 5A',          'Nivel 3',  85, 'NORMAL'),
('EST-ZA-M02-N2', 'Cable UTP Cat6',      'Nivel 2',   4, 'AGOTADO'),
('EST-ZA-M02-N1', 'Conector RJ45',       'Nivel 1', 200, 'NORMAL'),
('EST-ZB-M01-N3', 'Aceite ISO 46',       'Nivel 3',   2, 'AGOTADO'),
('EST-ZB-M01-N2', 'Grasa multiusos',     'Nivel 2',  14, 'ALERTA'),
('EST-ZB-M01-N1', 'Guante dieléctrico',  'Nivel 1',  22, 'NORMAL'),
('EST-ZB-M02-N3', 'Casco seguridad ABS', 'Nivel 3',   8, 'NORMAL'),
('EST-ZB-M02-N2', 'Limpiador contactos', 'Nivel 2',   6, 'ALERTA'),
('EST-ZB-M02-N1', 'Cinta aislante 20m',  'Nivel 1',  45, 'NORMAL'),
('EST-ZC-M01-N3', 'Perno hexagonal M10', 'Nivel 3', 150, 'NORMAL'),
('EST-ZC-M01-N2', 'Tuerca autoblocante', 'Nivel 2',  25, 'ALERTA'),
('EST-ZC-M01-N1', 'Espiral protector',   'Nivel 1',   5, 'AGOTADO'),
('EST-ZC-M02-N3', 'Brida plástica 30cm', 'Nivel 3',  90, 'NORMAL');

-- ── Seed: Audit log ───────────────────────────────────────────────────────────
INSERT INTO audit_log (id, usuario, accion, recurso, ip, resultado) VALUES
(UUID(), 'admin',  'LOGIN',           'auth',      '192.168.1.100', 'exitoso'),
(UUID(), 'OP-001', 'UPDATE_ESTANTE',  'estantes',  '192.168.1.101', 'exitoso'),
(UUID(), 'OP-002', 'CREATE_PRODUCTO', 'productos', '192.168.1.102', 'exitoso'),
(UUID(), 'OP-003', 'LOGIN',           'auth',      '192.168.1.103', 'fallido'),
(UUID(), 'admin',  'DELETE_USER',     'users',     '192.168.1.100', 'exitoso');

-- ── Seed: Historial de movimientos ───────────────────────────────────────────
INSERT INTO historial (id, tipo, producto_id, producto_nombre, cantidad, ubicacion, operador, nota) VALUES
(UUID(), 'entrada', @p01, 'Tornillo M6x30',     200, 'EST-ZA-M01-N3', 'OP-001', NULL),
(UUID(), 'salida',  @p07, 'Cable UTP Cat6',      20, 'EST-ZA-M02-N2', 'OP-001', NULL),
(UUID(), 'ajuste',  @p13, 'Aceite ISO 46',       -3, 'EST-ZB-M01-N3', 'admin',  'Ajuste por merma'),
(UUID(), 'entrada', @p08, 'Conector RJ45',      100, 'EST-ZA-M02-N1', 'OP-002', NULL),
(UUID(), 'salida',  @p14, 'Grasa multiusos',      5, 'EST-ZB-M01-N2', 'OP-002', NULL),
(UUID(), 'entrada', @p03, 'Arandela plana 6mm', 500, 'EST-ZA-M01-N1', 'OP-001', NULL);

-- ── Verificación ─────────────────────────────────────────────────────────────
SELECT 'users'         AS tabla, COUNT(*) AS registros FROM users
UNION ALL
SELECT 'productos',    COUNT(*) FROM productos
UNION ALL
SELECT 'estantes',     COUNT(*) FROM estantes
UNION ALL
SELECT 'alertas_config', COUNT(*) FROM alertas_config
UNION ALL
SELECT 'audit_log',    COUNT(*) FROM audit_log
UNION ALL
SELECT 'historial',    COUNT(*) FROM historial;
