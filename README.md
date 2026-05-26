# Sistema de Stock Inteligente — WMS Grupo 1

Sistema de gestión de almacén (Warehouse Management System) con inventario en tiempo real, control de estantes por niveles y alertas configurables por producto.

## Tecnologías

| Capa | Stack |
|------|-------|
| Frontend | React 18 · TypeScript · Vite · Tailwind CSS |
| Backend | Node.js · Express · TypeScript |
| Base de datos | MySQL 8.0 |
| Auth | JWT (Bearer token) |

---

## Requisitos previos

- **Node.js** ≥ 18 y **npm** ≥ 9
- **MySQL 8.0** corriendo localmente (servicio `MySQL80` en Windows)
- Git

---

## Instalación

### 1. Clonar el repositorio

```bash
git clone <url-del-repositorio>
cd Sistema-Stock-Inteligente-Grupo1
```

### 2. Configurar la base de datos

Abre **MySQL Workbench** (o cualquier cliente MySQL) y ejecuta el script completo:

```sql
SOURCE backend/database/setup.sql;
```

Esto crea la base de datos `wms_db`, las tablas y los usuarios de prueba.

> **Alternativa por consola:**
> ```bash
> mysql -u root -p < backend/database/setup.sql
> ```

Si MySQL 8 rechaza la conexión con `ER_ACCESS_DENIED`, descomenta estas dos líneas al inicio del script y ejecútalas primero:
```sql
ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY '';
FLUSH PRIVILEGES;
```

### 3. Configurar el backend

```bash
cd backend
npm install
```

Edita `backend/.env` y ajusta las credenciales de MySQL si son diferentes a las predeterminadas:

```env
PORT=3000
JWT_SECRET=wms_super_secret_key_change_in_production
JWT_EXPIRES_IN=8h
FRONTEND_URL=http://localhost:5174

DB_HOST=localhost
DB_PORT=3306
DB_USER=wms
DB_PASSWORD=wms2024
DB_NAME=wms_db
```

> El script `setup.sql` crea el usuario `wms` con contraseña `wms2024` automáticamente.

Inicia el servidor de desarrollo:

```bash
npm run dev
# Escucha en http://localhost:3000
```

### 4. Configurar el frontend

Abre una **nueva terminal**:

```bash
cd frontend
npm install
npm run dev
# Disponible en http://localhost:5174
```

El frontend se conecta al backend mediante la variable `VITE_API_URL` definida en `frontend/.env`:

```env
VITE_API_URL=http://localhost:3000/api
```

---

## Credenciales de prueba

Creadas por `setup.sql`:

| Rol | Operator ID | Contraseña |
|-----|-------------|------------|
| Administrador | `admin` | `admin123` |
| Operador | `OP-001` | `op1234` |
| Operador | `OP-002` | `op1234` |
| Viewer | `OP-003` | `op1234` |

> `OP-004` está marcado como **inactivo** en el seed — no puede iniciar sesión.

---

## Páginas disponibles

| Ruta | Descripción |
|------|-------------|
| `/` | Pantalla de login |
| `/dashboard` | Mapa de estantes con estados en tiempo real |
| `/productos` | Catálogo de productos (CRUD) |
| `/alertas` | Configuración de umbrales de alerta por producto |
| `/historial` | Historial de movimientos |
| `/perfil` | Perfil del operador |

---

## Funcionalidades principales

- **Estados automáticos**: el estado de cada nivel de estante (`NORMAL` / `ALERTA` / `AGOTADO`) se calcula automáticamente comparando el stock actual con los umbrales configurados en la página de Alertas.
- **Mover artículos**: arrastra stock de un nivel a otro con validación de compatibilidad de producto.
- **Sincronización**: el dashboard se actualiza desde el backend cada 30 segundos y de forma manual con el botón de recargar.
- **Autocomplete**: al editar un nivel, busca productos por nombre o código.

---

## Scripts disponibles

### Backend

```bash
npm run dev     # Servidor con hot-reload (ts-node-dev)
npm run build   # Compilar a dist/
npm start       # Ejecutar build de producción
```

### Frontend

```bash
npm run dev     # Servidor Vite con HMR
npm run build   # Build de producción en dist/
npm run preview # Previsualizar build
```

---

## Estructura del proyecto

```
├── backend/
│   ├── database/
│   │   └── setup.sql          # Schema + seed inicial
│   ├── src/
│   │   ├── routes/            # Endpoints REST
│   │   ├── db/                # Conexión MySQL
│   │   └── index.ts
│   └── .env                   # Variables de entorno
└── frontend/
    └── src/
        ├── pages/             # Vistas principales
        ├── store/             # StockContext (estado global)
        ├── services/          # api.ts — cliente HTTP centralizado
        └── components/
```
