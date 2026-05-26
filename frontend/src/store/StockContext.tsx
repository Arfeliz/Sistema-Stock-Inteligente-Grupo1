import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { productosApi, estantesApi, alertasApi } from '../services/api';
import type { ApiAlertaConfig } from '../services/api';

// ── Tipos compartidos ──────────────────────────────────────────────────────
export interface Producto {
  id: string;
  nombre: string;
  codigo: string;
  categoria: string;
  stockMinimo: number;
  unidad: string;
  // stockActual se deriva de los estantes (getStockActual)
}

export interface EstanteItem {
  codigo_ubicacion: string;
  producto: string; // nombre del producto o '(vacío)'
  nivel: string;
  stock: number;
  estado: 'NORMAL' | 'ALERTA' | 'AGOTADO';
}



// ── Lógica de estado automático ───────────────────────────────────────────
/** Calcula el estado de un nivel de estante según los umbrales configurados */
export function computeEstado(
  stock: number,
  productoNombre: string,
  productos: Producto[],
  alertaConfigs: ApiAlertaConfig[],
): EstanteItem['estado'] {
  if (stock <= 0 || productoNombre === '(vacío)') return 'AGOTADO';
  const prod = productos.find(p => p.nombre === productoNombre);
  if (!prod) return 'NORMAL';
  const cfg = alertaConfigs.find(a => a.productoId === prod.id);
  if (cfg) {
    if (stock <= cfg.umbralAgotado) return 'AGOTADO';
    if (stock <= cfg.umbralAlerta)  return 'ALERTA';
    return 'NORMAL';
  }
  // Sin config: usar stockMinimo como umbral de alerta
  if (stock < prod.stockMinimo) return 'ALERTA';
  return 'NORMAL';
}

// ── Contrato del contexto ──────────────────────────────────────────────────
interface StockContextType {
  productos: Producto[];
  estanteItems: EstanteItem[];
  alertaConfigs: ApiAlertaConfig[];
  /** Calcula el estado automático de un nivel según umbrales de alertas */
  computeEstadoItem: (stock: number, productoNombre: string) => EstanteItem['estado'];
  /** Suma del stock de todos los niveles de estante que contienen este producto */
  getStockActual: (nombre: string) => number;
  loading: boolean;
  apiError: string | null;
  addProducto: (data: Omit<Producto, 'id'>) => Promise<void>;
  /** prevNombre se usa para hacer el cascade rename en los estantes */
  updateProducto: (id: string, data: Omit<Producto, 'id'>, prevNombre: string) => Promise<void>;
  /** Eliminar producto y limpiar sus ubicaciones en estantes */
  deleteProducto: (id: string, nombre: string) => Promise<void>;
  setEstanteItems: React.Dispatch<React.SetStateAction<EstanteItem[]>>;
}

const StockContext = createContext<StockContextType | null>(null);

// ── Provider ───────────────────────────────────────────────────────────────
export function StockProvider({ children }: { children: React.ReactNode }) {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [estanteItems, setEstanteItems] = useState<EstanteItem[]>([]);
  const [alertaConfigs, setAlertaConfigs] = useState<ApiAlertaConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // Load real data from API on mount — no mock fallback
  useEffect(() => {
    setLoading(true);
    setApiError(null);
    Promise.all([productosApi.getAll(), estantesApi.getAll(), alertasApi.getAll()])
      .then(([prods, estantes, alertas]) => {
        setProductos(prods);
        setAlertaConfigs(alertas);
        // Recalculate estado for all items based on fresh alert configs
        setEstanteItems(estantes.map(item => ({
          ...item,
          estado: computeEstado(item.stock, item.producto, prods, alertas),
        })));
      })
      .catch((err: unknown) => {
        setApiError(
          err instanceof Error ? err.message : 'No se pudo conectar con el servidor',
        );
      })
      .finally(() => setLoading(false));
  }, []);

  /** Wrapper memoizado para usar en componentes sin pasar productos/alertaConfigs */
  const computeEstadoItem = useCallback(
    (stock: number, productoNombre: string): EstanteItem['estado'] =>
      computeEstado(stock, productoNombre, productos, alertaConfigs),
    [productos, alertaConfigs],
  );

  /** Stock total del producto sumando todos sus niveles de estante */
  const getStockActual = useCallback(
    (nombre: string): number =>
      estanteItems
        .filter(i => i.producto === nombre)
        .reduce((sum, i) => sum + i.stock, 0),
    [estanteItems],
  );

  const addProducto = useCallback(async (data: Omit<Producto, 'id'>) => {
    // Optimistic update
    const tempId = `temp-${Date.now()}`;
    setProductos(prev => [...prev, { ...data, id: tempId }]);
    try {
      const created = await productosApi.create(data);
      setProductos(prev => prev.map(p => p.id === tempId ? created : p));
    } catch {
      // Revert on failure — keep temp entry since backend may be offline
    }
  }, []);

  const updateProducto = useCallback(
    async (id: string, data: Omit<Producto, 'id'>, prevNombre: string) => {
      // Optimistic update
      setProductos(prev => prev.map(p => (p.id === id ? { ...data, id } : p)));
      if (data.nombre !== prevNombre) {
        setEstanteItems(prev =>
          prev.map(i => (i.producto === prevNombre ? { ...i, producto: data.nombre } : i)),
        );
      }
      try {
        await productosApi.update(id, data);
      } catch {
        /* keep optimistic state */
      }
    },
    [],
  );

  const deleteProducto = useCallback(async (id: string, nombre: string) => {
    // Optimistic update
    setProductos(prev => prev.filter(p => p.id !== id));
    setEstanteItems(prev =>
      prev.map(i =>
        i.producto === nombre
          ? { ...i, producto: '(vacío)', stock: 0, estado: 'AGOTADO' as const }
          : i,
      ),
    );
    try {
      await productosApi.remove(id);
    } catch {
      /* keep optimistic state */
    }
  }, []);

  return (
    <StockContext.Provider
      value={{
        productos,
        estanteItems,
        alertaConfigs,
        computeEstadoItem,
        loading,
        apiError,
        getStockActual,
        addProducto,
        updateProducto,
        deleteProducto,
        setEstanteItems,
      }}
    >
      {children}
    </StockContext.Provider>
  );
}

// ── Hook ───────────────────────────────────────────────────────────────────
export function useStockContext(): StockContextType {
  const ctx = useContext(StockContext);
  if (!ctx) throw new Error('useStockContext debe usarse dentro de StockProvider');
  return ctx;
}
