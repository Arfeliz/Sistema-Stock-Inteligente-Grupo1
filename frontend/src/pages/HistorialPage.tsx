import React, { useState, useEffect } from 'react';
import { historialApi, type ApiHistorialEntry } from '../services/api';
import { useStockContext } from '../store/StockContext';

// ── Local types ────────────────────────────────────────────────────────────────
type TipoFiltro = 'ALL' | 'entrada' | 'salida' | 'ajuste';

interface MovimientoForm {
  tipo: 'entrada' | 'salida' | 'ajuste';
  productoId: string;
  productoNombre: string;
  cantidad: string;
  ubicacion: string;
  nota: string;
}

const FORM_EMPTY: MovimientoForm = {
  tipo: 'entrada', productoId: '', productoNombre: '',
  cantidad: '', ubicacion: '', nota: '',
};

// ── Badge helpers ──────────────────────────────────────────────────────────────
const tipoBadge = (tipo: ApiHistorialEntry['tipo']) => {
  switch (tipo) {
    case 'entrada': return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40';
    case 'salida':  return 'bg-rose-500/20    text-rose-400    border border-rose-500/40';
    case 'ajuste':  return 'bg-amber-500/20   text-amber-400   border border-amber-500/40';
  }
};

const tipoIcon = (tipo: ApiHistorialEntry['tipo']) => {
  switch (tipo) {
    case 'entrada': return 'arrow_downward';
    case 'salida':  return 'arrow_upward';
    case 'ajuste':  return 'tune';
  }
};

// ── Fallback mock ──────────────────────────────────────────────────────────────
const MOCK_MOVIMIENTOS: ApiHistorialEntry[] = [
  { id: '1', timestamp: '2026-05-24 08:32', tipo: 'entrada', productoId: '1', productoNombre: 'Tornillo M6x30',  cantidad: 200, ubicacion: 'EST-ZA-M01-N3', operador: 'admin',  nota: 'Reposición proveedor' },
  { id: '2', timestamp: '2026-05-24 09:15', tipo: 'salida',  productoId: '7', productoNombre: 'Cable UTP Cat6',  cantidad: 50,  ubicacion: 'EST-ZA-M02-N2', operador: 'OP-001', nota: 'Pedido #4421' },
  { id: '3', timestamp: '2026-05-24 10:47', tipo: 'ajuste',  productoId: '6', productoNombre: 'Fusible 5A',      cantidad: -5,  ubicacion: 'EST-ZA-M02-N3', operador: 'admin',  nota: 'Corrección inventario' },
  { id: '4', timestamp: '2026-05-23 14:20', tipo: 'salida',  productoId: '13',productoNombre: 'Aceite ISO 46',   cantidad: 10,  ubicacion: 'EST-ZB-M01-N3', operador: 'OP-002', nota: 'Mantenimiento maquinaria' },
  { id: '5', timestamp: '2026-05-23 16:05', tipo: 'entrada', productoId: '2', productoNombre: 'Tuerca M6',       cantidad: 500, ubicacion: 'EST-ZA-M01-N2', operador: 'admin',  nota: 'Reposición proveedor' },
];

// ── Component ──────────────────────────────────────────────────────────────────
const HistorialPage: React.FC = () => {
  const { productos, estanteItems } = useStockContext();

  const [movimientos, setMovimientos] = useState<ApiHistorialEntry[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [filtroTipo,  setFiltroTipo]  = useState<TipoFiltro>('ALL');
  const [search,      setSearch]      = useState('');

  // New movement modal
  const [showModal,   setShowModal]   = useState(false);
  const [form,        setForm]        = useState<MovimientoForm>(FORM_EMPTY);
  const [formErrors,  setFormErrors]  = useState<Partial<MovimientoForm>>({});
  const [saving,      setSaving]      = useState(false);

  // Toast
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    historialApi.getAll()
      .then(data => setMovimientos(data))
      .catch(() => setMovimientos(MOCK_MOVIMIENTOS))
      .finally(() => setLoading(false));
  }, []);

  const filtered = movimientos
    .filter(m => filtroTipo === 'ALL' || m.tipo === filtroTipo)
    .filter(m =>
      !search ||
      m.productoNombre.toLowerCase().includes(search.toLowerCase()) ||
      m.ubicacion.toLowerCase().includes(search.toLowerCase()) ||
      m.operador.toLowerCase().includes(search.toLowerCase())
    );

  // ── Handlers ──────────────────────────────────────────────────────────────────
  function openModal() {
    setForm(FORM_EMPTY);
    setFormErrors({});
    setShowModal(true);
  }

  function handleProductoSelect(productoId: string) {
    const p = productos.find(x => x.id === productoId);
    setForm(prev => ({ ...prev, productoId, productoNombre: p?.nombre ?? '' }));
  }

  function validateForm(): boolean {
    const errs: Partial<MovimientoForm> = {};
    if (!form.productoNombre.trim()) errs.productoNombre = 'Requerido';
    if (!form.ubicacion.trim())      errs.ubicacion      = 'Requerido';
    if (!form.cantidad || isNaN(Number(form.cantidad)) || Number(form.cantidad) === 0) errs.cantidad = 'Número ≠ 0';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSave() {
    if (!validateForm()) return;
    setSaving(true);
    try {
      const created = await historialApi.create({
        tipo: form.tipo,
        productoId: form.productoId,
        productoNombre: form.productoNombre.trim(),
        cantidad: Number(form.cantidad),
        ubicacion: form.ubicacion.trim(),
        nota: form.nota.trim() || undefined,
      });
      setMovimientos(prev => [created, ...prev]);
      setShowModal(false);
      showToast('Movimiento registrado');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error al guardar', false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-4 sm:p-6">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-[60] flex items-center gap-2 px-4 py-3 rounded-lg border shadow-xl text-sm font-medium ${toast.ok ? 'bg-emerald-900/90 border-emerald-600/60 text-emerald-200' : 'bg-rose-900/90 border-rose-600/60 text-rose-200'}`}>
          <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>{toast.ok ? 'check_circle' : 'error'}</span>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-100">Historial de Movimientos</h2>
          <p className="text-xs text-slate-500 mt-0.5">Entradas, salidas y ajustes de stock</p>
        </div>
        <button
          onClick={openModal}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>add</span>
          Nuevo movimiento
        </button>
      </div>

      {/* Filters row */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="flex items-center gap-2 flex-wrap">
          {(['ALL', 'entrada', 'salida', 'ajuste'] as const).map(t => (
            <button
              key={t}
              onClick={() => setFiltroTipo(t)}
              className={`px-3 py-1 text-xs font-medium rounded-md border transition-all uppercase tracking-wider ${
                filtroTipo === t
                  ? t === 'entrada' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60'
                  : t === 'salida'  ? 'bg-rose-500/20 text-rose-300 border-rose-500/60'
                  : t === 'ajuste'  ? 'bg-amber-500/20 text-amber-300 border-amber-500/60'
                  : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/60'
                  : 'bg-transparent text-slate-500 border-slate-700 hover:border-slate-500 hover:text-slate-300'
              }`}
            >
              {t === 'ALL' ? 'Todos' : t}
            </button>
          ))}
        </div>
        <div className="relative sm:ml-auto">
          <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" style={{ fontSize: '15px' }}>search</span>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar producto, ubicación…"
            className="w-full sm:w-56 bg-slate-800/60 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Timeline */}
      {loading ? (
        <div className="flex items-center justify-center py-16 gap-2 text-slate-500">
          <span className="material-symbols-outlined animate-spin" style={{ fontSize: '22px' }}>sync</span>
          <span className="text-sm">Cargando historial…</span>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(m => (
            <div key={m.id} className="bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-3 flex items-center gap-4">
              <div className={`flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0 ${tipoBadge(m.tipo)}`}>
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>{tipoIcon(m.tipo)}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-slate-100 truncate">{m.productoNombre}</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${tipoBadge(m.tipo)}`}>{m.tipo}</span>
                </div>
                <div className="flex items-center gap-3 mt-0.5 text-xs text-slate-500 flex-wrap">
                  <span className="font-mono">{m.ubicacion}</span>
                  {m.nota && <><span>·</span><span className="truncate max-w-[200px]">{m.nota}</span></>}
                  <span>·</span>
                  <span>op: {m.operador}</span>
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <p className={`text-base font-bold ${m.cantidad > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {m.cantidad > 0 ? '+' : ''}{m.cantidad}
                </p>
                <p className="text-[10px] text-slate-500 font-mono">{m.timestamp}</p>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="py-12 text-center text-slate-500 text-sm">No hay movimientos que coincidan.</div>
          )}
        </div>
      )}

      {/* ── Modal: Nuevo movimiento ── */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/60 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-1.5 bg-indigo-600/20 rounded-lg">
                  <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '18px' }}>swap_vert</span>
                </div>
                <h3 className="text-base font-bold text-slate-100">Nuevo Movimiento</h3>
              </div>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-500 hover:text-slate-100 transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
              </button>
            </div>

            <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">
              {/* Tipo */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">Tipo de movimiento</label>
                <div className="flex gap-2">
                  {(['entrada', 'salida', 'ajuste'] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => setForm(p => ({ ...p, tipo: t }))}
                      className={`flex-1 py-2 text-xs font-semibold rounded-lg border uppercase tracking-wider transition-all ${
                        form.tipo === t
                          ? t === 'entrada' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60'
                          : t === 'salida'  ? 'bg-rose-500/20 text-rose-300 border-rose-500/60'
                          : 'bg-amber-500/20 text-amber-300 border-amber-500/60'
                          : 'bg-transparent text-slate-500 border-slate-700 hover:border-slate-600 hover:text-slate-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Producto */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Producto <span className="text-rose-400">*</span></label>
                <select
                  value={form.productoId}
                  onChange={e => handleProductoSelect(e.target.value)}
                  className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 ${formErrors.productoNombre ? 'border-rose-600' : 'border-slate-700'}`}
                >
                  <option value="">— Seleccionar producto —</option>
                  {productos.map(p => (
                    <option key={p.id} value={p.id}>{p.nombre} ({p.codigo})</option>
                  ))}
                </select>
                {formErrors.productoNombre && <p className="text-xs text-rose-400 mt-1">{formErrors.productoNombre}</p>}
              </div>

              {/* Ubicación + Cantidad */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Ubicación <span className="text-rose-400">*</span></label>
                  <select
                    value={form.ubicacion}
                    onChange={e => setForm(p => ({ ...p, ubicacion: e.target.value }))}
                    className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm font-mono text-indigo-300 focus:outline-none focus:border-indigo-500 ${formErrors.ubicacion ? 'border-rose-600' : 'border-slate-700'}`}
                  >
                    <option value="">— Estante —</option>
                    {estanteItems.map(e => (
                      <option key={e.codigo_ubicacion} value={e.codigo_ubicacion}>{e.codigo_ubicacion}</option>
                    ))}
                  </select>
                  {formErrors.ubicacion && <p className="text-xs text-rose-400 mt-1">{formErrors.ubicacion}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Cantidad <span className="text-rose-400">*</span></label>
                  <input
                    type="number"
                    value={form.cantidad}
                    onChange={e => setForm(p => ({ ...p, cantidad: e.target.value }))}
                    placeholder={form.tipo === 'ajuste' ? 'Ej: -5 o +20' : 'Ej: 100'}
                    className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 ${formErrors.cantidad ? 'border-rose-600' : 'border-slate-700'}`}
                  />
                  {formErrors.cantidad && <p className="text-xs text-rose-400 mt-1">{formErrors.cantidad}</p>}
                </div>
              </div>

              {/* Nota */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Nota / Motivo <span className="text-slate-500 font-normal">(opcional)</span></label>
                <input
                  type="text"
                  value={form.nota}
                  onChange={e => setForm(p => ({ ...p, nota: e.target.value }))}
                  placeholder="Ej: Reposición proveedor, Pedido #1234…"
                  className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-700/60 flex-shrink-0">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-slate-100 border border-slate-700 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-lg transition-colors"
              >
                {saving && <span className="material-symbols-outlined animate-spin" style={{ fontSize: '14px' }}>sync</span>}
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>save</span>
                Registrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HistorialPage;
