import React, { useState } from 'react';
import { useStockContext } from '../store/StockContext';
import type { Producto } from '../store/StockContext';

const CATEGORIAS = ['Ferretería', 'Electrónica', 'Lubricantes', 'Herramientas', 'Seguridad', 'Otro'];
const UNIDADES = ['pcs', 'm', 'L', 'kg', 'caja', 'rollo', 'par'];

interface FormData {
  nombre: string;
  codigo: string;
  categoria: string;
  unidad: string;
  stockMinimo: string;
}

const FORM_EMPTY: FormData = { nombre: '', codigo: '', categoria: 'Ferretería', unidad: 'pcs', stockMinimo: '0' };

interface ConfigAlerta {
  umbralAlerta: number;
  umbralAgotado: number;
  notificacionSonido: boolean;
  notificacionEmail: boolean;
}

const DEFAULT_ALERTA: ConfigAlerta = {
  umbralAlerta: 20,
  umbralAgotado: 5,
  notificacionSonido: true,
  notificacionEmail: false,
};

function stockBadge(actual: number, minimo: number) {
  const pct = minimo > 0 ? actual / minimo : 1;
  if (actual === 0) return { label: 'Agotado', cls: 'bg-rose-950/60 text-rose-400 border-rose-700/40' };
  if (pct < 0.5) return { label: 'Crítico', cls: 'bg-rose-950/40 text-rose-400 border-rose-700/30' };
  if (pct < 1) return { label: 'Bajo', cls: 'bg-amber-950/40 text-amber-400 border-amber-700/30' };
  return { label: 'Normal', cls: 'bg-emerald-950/40 text-emerald-400 border-emerald-700/30' };
}

const ProductosPage: React.FC = () => {
  const { productos, getStockActual, addProducto, updateProducto, deleteProducto, loading, apiError } = useStockContext();
  const [search, setSearch] = useState('');

  // Formulario crear / editar
  const [showForm, setShowForm] = useState(false);
  const [editProducto, setEditProducto] = useState<Producto | null>(null);
  const [formData, setFormData] = useState<FormData>(FORM_EMPTY);
  const [formErrors, setFormErrors] = useState<Partial<FormData>>({});

  // Alerta modal
  const [alertaProducto, setAlertaProducto] = useState<Producto | null>(null);
  const [alertaConfig, setAlertaConfig] = useState<ConfigAlerta>(DEFAULT_ALERTA);

  // Borrar modal
  const [pendingDelete, setPendingDelete] = useState<Producto | null>(null);

  const filtered = productos.filter(p =>
    p.nombre.toLowerCase().includes(search.toLowerCase()) ||
    p.codigo.toLowerCase().includes(search.toLowerCase())
  );

  function openNewForm() {
    setEditProducto(null);
    setFormData(FORM_EMPTY);
    setFormErrors({});
    setShowForm(true);
  }

  function openEditForm(p: Producto) {
    setEditProducto(p);
    setFormData({
      nombre: p.nombre,
      codigo: p.codigo,
      categoria: p.categoria,
      unidad: p.unidad,
      stockMinimo: String(p.stockMinimo),
    });
    setFormErrors({});
    setShowForm(true);
  }

  function validateForm(): boolean {
    const errs: Partial<FormData> = {};
    if (!formData.nombre.trim()) errs.nombre = 'Requerido';
    if (!formData.codigo.trim()) errs.codigo = 'Requerido';
    if (isNaN(Number(formData.stockMinimo)) || Number(formData.stockMinimo) < 0) errs.stockMinimo = 'Número ≥ 0';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function saveForm() {
    if (!validateForm()) return;
    const data: Omit<Producto, 'id'> = {
      nombre: formData.nombre.trim(),
      codigo: formData.codigo.trim().toUpperCase(),
      categoria: formData.categoria,
      unidad: formData.unidad,
      stockMinimo: Number(formData.stockMinimo),
    };
    if (editProducto) {
      updateProducto(editProducto.id, data, editProducto.nombre);
      // TODO: PUT /api/productos/:id
    } else {
      addProducto(data);
      // TODO: POST /api/productos
    }
    setShowForm(false);
  }

  function openAlerta(p: Producto) {
    setAlertaProducto(p);
    setAlertaConfig({ ...DEFAULT_ALERTA });
  }

  function saveAlerta() {
    // TODO: PUT /api/config/alertas/:productoId
    setAlertaProducto(null);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    deleteProducto(pendingDelete.id, pendingDelete.nombre);
    setPendingDelete(null);
    // TODO: DELETE /api/productos/:id
  }

  return (
    <div className="p-4 sm:p-6">
      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16 text-slate-400 text-sm gap-3">
          <span className="material-symbols-outlined animate-spin" style={{ fontSize: '20px' }}>progress_activity</span>
          Cargando productos...
        </div>
      )}
      {/* API Error */}
      {!loading && apiError && (
        <div className="mb-4 flex items-center gap-3 px-4 py-3 bg-rose-950/40 border border-rose-700/40 rounded-lg text-rose-400 text-sm">
          <span className="material-symbols-outlined flex-shrink-0" style={{ fontSize: '18px' }}>error</span>
          <span>Error al cargar datos: <strong>{apiError}</strong></span>
        </div>
      )}
      {!loading && (
      <>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-100">Gestión de Productos</h2>
          <p className="text-xs text-slate-500 mt-0.5">Catálogo de productos del almacén</p>
        </div>
        <button
          onClick={openNewForm}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>add</span>
          Nuevo Producto
        </button>
      </div>

      {/* Search */}
      <div className="mb-4 relative max-w-sm">
        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" style={{ fontSize: '16px' }}>search</span>
        <input
          type="text"
          placeholder="Buscar por nombre o código..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full bg-slate-800/60 border border-slate-700 rounded-lg pl-9 pr-4 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
        />
      </div>

      {/* Table */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 bg-slate-900/40">
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Código</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Nombre</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider hidden md:table-cell">Categoría</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Stock Actual</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider hidden sm:table-cell">Stock Mín.</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/40">
            {filtered.map(p => {
              const stockActual = getStockActual(p.nombre);
              const badge = stockBadge(stockActual, p.stockMinimo);
              return (
                <tr key={p.id} className="hover:bg-slate-700/20 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-indigo-400">{p.codigo}</td>
                  <td className="px-4 py-3 text-slate-200">{p.nombre}</td>
                  <td className="px-4 py-3 text-slate-400 hidden md:table-cell">{p.categoria}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-100">{stockActual}</span>
                      <span className="text-xs text-slate-500">{p.unidad}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-400 hidden sm:table-cell">{p.stockMinimo} {p.unidad}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openAlerta(p)}
                        title="Configurar alertas"
                        className="p-1.5 text-slate-400 hover:text-amber-400 hover:bg-amber-950/40 rounded transition-colors"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>notifications</span>
                      </button>
                      <button
                        onClick={() => openEditForm(p)}
                        title="Editar producto"
                        className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-700 rounded transition-colors"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>edit</span>
                      </button>
                      <button
                        onClick={() => setPendingDelete(p)}
                        title="Eliminar producto"
                        className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 rounded transition-colors"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="py-12 text-center text-slate-500 text-sm">No se encontraron productos</div>
        )}
      </div>

      {/* Modal: Nuevo / Editar Producto */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-lg">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/60">
              <div className="flex items-center gap-3">
                <div className="p-1.5 bg-indigo-600/20 rounded-lg">
                  <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '18px' }}>
                    {editProducto ? 'edit' : 'add_box'}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-100">
                  {editProducto ? 'Editar Producto' : 'Nuevo Producto'}
                </h3>
              </div>
              <button onClick={() => setShowForm(false)} className="p-1 text-slate-500 hover:text-slate-100 transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-5 space-y-4">
              {/* Nombre */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Nombre <span className="text-rose-400">*</span></label>
                <input
                  type="text"
                  value={formData.nombre}
                  onChange={e => setFormData(prev => ({ ...prev, nombre: e.target.value }))}
                  placeholder="Ej: Tornillo M8x40"
                  className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors ${
                    formErrors.nombre ? 'border-rose-600' : 'border-slate-700'
                  }`}
                />
                {formErrors.nombre && <p className="text-xs text-rose-400 mt-1">{formErrors.nombre}</p>}
              </div>

              {/* Código */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Código <span className="text-rose-400">*</span></label>
                <input
                  type="text"
                  value={formData.codigo}
                  onChange={e => setFormData(prev => ({ ...prev, codigo: e.target.value }))}
                  placeholder="Ej: TRN-M8-040"
                  className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm font-mono text-indigo-300 placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors ${
                    formErrors.codigo ? 'border-rose-600' : 'border-slate-700'
                  }`}
                />
                {formErrors.codigo && <p className="text-xs text-rose-400 mt-1">{formErrors.codigo}</p>}
              </div>

              {/* Categoría + Unidad */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Categoría</label>
                  <select
                    value={formData.categoria}
                    onChange={e => setFormData(prev => ({ ...prev, categoria: e.target.value }))}
                    className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Unidad</label>
                  <select
                    value={formData.unidad}
                    onChange={e => setFormData(prev => ({ ...prev, unidad: e.target.value }))}
                    className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    {UNIDADES.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>

              {/* Stock Mínimo */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Stock Mínimo <span className="text-rose-400">*</span></label>
                <input
                  type="number" min="0"
                  value={formData.stockMinimo}
                  onChange={e => setFormData(prev => ({ ...prev, stockMinimo: e.target.value }))}
                  className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 transition-colors ${
                    formErrors.stockMinimo ? 'border-rose-600' : 'border-slate-700'
                  }`}
                />
                {formErrors.stockMinimo && <p className="text-xs text-rose-400 mt-1">{formErrors.stockMinimo}</p>}
              </div>
              <div className="flex items-center gap-2 bg-slate-900/40 border border-slate-700/40 rounded-lg px-3 py-2.5">
                <span className="material-symbols-outlined text-indigo-400 flex-shrink-0" style={{ fontSize: '14px' }}>shelves</span>
                <p className="text-[11px] text-slate-400">
                  El <span className="font-semibold text-slate-300">stock actual</span> se calcula automáticamente sumando el inventario de todos los estantes asignados a este producto.
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-700/60">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-slate-100 border border-slate-700 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={saveForm}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>save</span>
                {editProducto ? 'Guardar cambios' : 'Agregar producto'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Configurar Alertas */}
      {alertaProducto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-base font-bold text-slate-100">Configurar Alertas</h3>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">{alertaProducto.codigo} — {alertaProducto.nombre}</p>
              </div>
              <button onClick={() => setAlertaProducto(null)} className="p-1 text-slate-500 hover:text-slate-100 transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
              </button>
            </div>

            <div className="space-y-5">
              {/* Umbral Alerta */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-medium text-slate-300">Umbral de alerta</label>
                  <span className="text-xs font-mono text-amber-400">{alertaConfig.umbralAlerta} {alertaProducto.unidad}</span>
                </div>
                <input
                  type="range" min={1} max={200} value={alertaConfig.umbralAlerta}
                  onChange={e => setAlertaConfig(prev => ({ ...prev, umbralAlerta: Number(e.target.value) }))}
                  className="w-full accent-amber-500"
                />
                <p className="text-xs text-slate-500 mt-1">Notifica cuando el stock baja de este nivel</p>
              </div>

              {/* Umbral Agotado */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-medium text-slate-300">Umbral crítico / agotado</label>
                  <span className="text-xs font-mono text-rose-400">{alertaConfig.umbralAgotado} {alertaProducto.unidad}</span>
                </div>
                <input
                  type="range" min={0} max={Math.max(alertaConfig.umbralAlerta - 1, 1)} value={alertaConfig.umbralAgotado}
                  onChange={e => setAlertaConfig(prev => ({ ...prev, umbralAgotado: Number(e.target.value) }))}
                  className="w-full accent-rose-500"
                />
                <p className="text-xs text-slate-500 mt-1">Se marca como agotado por debajo de este nivel</p>
              </div>

              {/* Toggles */}
              <div className="flex flex-col gap-3 pt-1">
                <label className="flex items-center justify-between cursor-pointer">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-slate-400" style={{ fontSize: '16px' }}>volume_up</span>
                    <span className="text-sm text-slate-300">Notificación sonora</span>
                  </div>
                  <button
                    onClick={() => setAlertaConfig(prev => ({ ...prev, notificacionSonido: !prev.notificacionSonido }))}
                    className={`relative w-10 h-5 rounded-full transition-colors ${alertaConfig.notificacionSonido ? 'bg-indigo-600' : 'bg-slate-700'}`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${alertaConfig.notificacionSonido ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-slate-400" style={{ fontSize: '16px' }}>mail</span>
                    <span className="text-sm text-slate-300">Notificación por email</span>
                  </div>
                  <button
                    onClick={() => setAlertaConfig(prev => ({ ...prev, notificacionEmail: !prev.notificacionEmail }))}
                    className={`relative w-10 h-5 rounded-full transition-colors ${alertaConfig.notificacionEmail ? 'bg-indigo-600' : 'bg-slate-700'}`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${alertaConfig.notificacionEmail ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-slate-700/60">
              <button
                onClick={() => setAlertaProducto(null)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-slate-100 border border-slate-700 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={saveAlerta}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>save</span>
                Guardar alertas
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirmar Borrado */}
      {pendingDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 w-full max-w-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-rose-950/60 rounded-lg">
                <span className="material-symbols-outlined text-rose-400" style={{ fontSize: '20px' }}>delete_forever</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-100">Eliminar producto</h3>
                <p className="text-xs text-slate-400">Esta acción no se puede deshacer</p>
              </div>
            </div>
            <p className="text-sm text-slate-300 mb-1">
              ¿Seguro que deseas eliminar <span className="font-semibold text-slate-100">{pendingDelete.nombre}</span>?
            </p>
            <p className="text-xs text-slate-500 font-mono mb-2">{pendingDelete.codigo}</p>
            <div className="flex items-start gap-2 bg-amber-950/40 border border-amber-700/30 rounded-lg px-3 py-2 mb-5">
              <span className="material-symbols-outlined text-amber-400 flex-shrink-0 mt-0.5" style={{ fontSize: '13px' }}>warning</span>
              <p className="text-xs text-amber-400">Las ubicaciones de estante asignadas a este producto quedarán vacías.</p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-slate-100 border border-slate-700 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDelete}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-rose-700 hover:bg-rose-600 text-white rounded-lg transition-colors"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>delete</span>
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
};

export default ProductosPage;
