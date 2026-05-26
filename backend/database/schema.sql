-- ============================================================
--  WMS Intelligent – MySQL Schema
--  Ejecutar: mysql -u root -p < database/schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS wms_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE wms_db;

-- ── Usuarios ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            VARCHAR(36)   NOT NULL,
  operator_id   VARCHAR(50)   NOT NULL,
  name          VARCHAR(100)  NOT NULL,
  email         VARCHAR(150)  NOT NULL,
  role          ENUM('admin','operator','viewer') NOT NULL DEFAULT 'operator',
  permissions   JSON          NOT NULL,
  zona          VARCHAR(50)   NOT NULL DEFAULT 'Sin asignar',
  estado        ENUM('activo','inactivo') NOT NULL DEFAULT 'activo',
  password_hash VARCHAR(255)  NOT NULL,
  created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_operator_id (operator_id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Catálogo de productos ────────────────────────────────────
CREATE TABLE IF NOT EXISTS productos (
  id           VARCHAR(36)   NOT NULL,
  nombre       VARCHAR(150)  NOT NULL,
  codigo       VARCHAR(50)   NOT NULL,
  categoria    VARCHAR(100)  NOT NULL,
  stock_minimo INT UNSIGNED  NOT NULL DEFAULT 0,
  unidad       VARCHAR(20)   NOT NULL,
  created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_productos_nombre (nombre),
  UNIQUE KEY uq_productos_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Ubicaciones de estante ───────────────────────────────────
CREATE TABLE IF NOT EXISTS estantes (
  codigo_ubicacion VARCHAR(50)   NOT NULL,
  producto_nombre  VARCHAR(150)  NOT NULL DEFAULT '(vacío)',
  nivel            VARCHAR(50)   NOT NULL,
  stock            INT UNSIGNED  NOT NULL DEFAULT 0,
  estado           ENUM('NORMAL','ALERTA','AGOTADO') NOT NULL DEFAULT 'AGOTADO',
  updated_at       TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (codigo_ubicacion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Configuración de alertas por producto ────────────────────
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

-- ── Registro de auditoría ────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_log (
  id        VARCHAR(36)   NOT NULL,
  timestamp TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  usuario   VARCHAR(50)   NOT NULL,
  accion    VARCHAR(100)  NOT NULL,
  recurso   VARCHAR(200)  NOT NULL,
  ip        VARCHAR(45)   NOT NULL,
  resultado ENUM('exitoso','fallido') NOT NULL,
  PRIMARY KEY (id),
  INDEX idx_al_timestamp (timestamp),
  INDEX idx_al_usuario   (usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Historial de movimientos ─────────────────────────────────
CREATE TABLE IF NOT EXISTS historial (
  id              VARCHAR(36)   NOT NULL,
  timestamp       TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  tipo            ENUM('entrada','salida','ajuste') NOT NULL,
  producto_id     VARCHAR(36)   NOT NULL,
  producto_nombre VARCHAR(150)  NOT NULL,
  cantidad        INT           NOT NULL,
  ubicacion       VARCHAR(50)   NOT NULL,
  operador        VARCHAR(50)   NOT NULL,
  nota            TEXT,
  PRIMARY KEY (id),
  INDEX idx_hist_timestamp  (timestamp),
  INDEX idx_hist_producto   (producto_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
