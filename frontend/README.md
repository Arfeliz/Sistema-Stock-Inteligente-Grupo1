# WMS-Intelligent Frontend

Proyecto frontend de React con TypeScript para la gestión de inventario inteligente.

## Estructura de Carpetas

```
src/
├── assets/              # Imágenes, iconos, fuentes
├── components/          # Componentes reutilizables (botones, modales, etc.)
├── features/            # Módulos de características principales
├── hooks/               # Hooks personalizados (useAuth, useFetch, etc.)
├── layouts/             # Componentes de layout (Header, Sidebar, etc.)
├── pages/               # Páginas de la aplicación (LoginPage, DashboardPage, etc.)
├── routes/              # Configuración de rutas
├── services/            # Servicios API (authService, inventoryService, etc.)
├── store/               # Estado global (Redux, Context, Zustand, etc.)
├── types/               # Tipos e interfaces de TypeScript
├── utils/               # Funciones utilitarias
├── App.tsx              # Componente principal
├── index.tsx            # Punto de entrada
└── style.css            # Estilos globales
```

## Descripción de Carpetas

### `src/assets/`
Almacena recursos estáticos como imágenes, iconos y fuentes.

### `src/components/`
Componentes reutilizables y agnósticos al dominio:
- Botones
- Modales
- Tarjetas
- Campos de entrada
- etc.

### `src/features/`
Módulos de características independientes con su propia lógica:
```
features/
├── auth/
│   ├── components/
│   ├── pages/
│   ├── services/
│   └── types/
├── inventory/
├── dashboard/
└── reports/
```

### `src/hooks/`
Hooks personalizados que encapsulan lógica reutilizable:
- `useAuth` - Gestión de autenticación
- `useFetch` - Peticiones HTTP
- `useLocalStorage` - Persistencia local
- etc.

### `src/layouts/`
Componentes que envuelven páginas:
- `AuthLayout` - Layouts para páginas de autenticación
- `MainLayout` - Layout principal con header y sidebar
- etc.

### `src/pages/`
Componentes de página (usualmente routing):
- `LoginPage`
- `DashboardPage`
- `InventoryPage`
- etc.

### `src/routes/`
Configuración de rutas y navegación:
- Definición de rutas
- Guards de ruta
- etc.

### `src/services/`
Servicios que se comunican con APIs:
- `authService` - Autenticación
- `inventoryService` - Gestión de inventario
- `apiClient` - Cliente HTTP configurado
- etc.

### `src/store/`
Gestión de estado global:
- Redux store
- Context providers
- Zustand stores
- etc.

### `src/types/`
Tipos e interfaces TypeScript compartidos:
- Modelos de datos
- Respuestas API
- Estados
- etc.

### `src/utils/`
Funciones utilitarias y helpers:
- Funciones de formato
- Validadores
- Constantes
- etc.

## Instalación y Ejecución

```bash
# Instalar dependencias
npm install

# Ejecutar en modo desarrollo
npm run dev

# Compilar para producción
npm build

# Preview de producción
npm preview
```

## Tecnologías

- **React 18** - UI Framework
- **TypeScript** - Tipado estático
- **Vite** - Build tool y dev server
- **Tailwind CSS** - Utilidad CSS
- **Material Icons** - Íconos

## Variables de Entorno

Crear un archivo `.env.local`:

```
VITE_API_URL=http://localhost:3000/api
```

## Convenciones

- Componentes en PascalCase: `LoginPage.tsx`
- Funciones/variables en camelCase: `handleSubmit`, `userData`
- Tipos/Interfaces en PascalCase: `User`, `LoginCredentials`
- Archivos de estilos: En línea o módulos CSS
- Imports: Rutas relativas cortas usando `@` alias (configurar en vite.config.ts)
