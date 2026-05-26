import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useStockContext } from '../store/StockContext';
import type { EstanteItem } from '../store/StockContext';
import { estantesApi } from '../services/api';

interface EstantesAgrupados {
  [moduloId: string]: EstanteItem[];
}

const ZONAS = ['ZA', 'ZB', 'ZC', 'ZD', 'ZE', 'ZF'];

function moduloOf(item: EstanteItem): string {
  const p = item.codigo_ubicacion.split('-');
  return `${p[0]}-${p[1]}-${p[2]}`;
}

function agruparEstantes(datos: EstanteItem[]): EstantesAgrupados {
  const agrupados: EstantesAgrupados = {};
  datos.forEach(item => {
    const key = moduloOf(item);
    if (!agrupados[key]) agrupados[key] = [];
    agrupados[key].push(item);
  });
  Object.keys(agrupados).forEach(key => {
    agrupados[key].sort((a, b) => b.codigo_ubicacion.localeCompare(a.codigo_ubicacion));
  });
  return agrupados;
}

function nextNivelCode(moduloId: string, items: EstanteItem[]): { codigo: string; nivel: string } {
  const existing = items.filter(i => moduloOf(i) === moduloId);
  const n = existing.length + 1;
  return { codigo: `${moduloId}-N${n}`, nivel: `Nivel ${n}` };
}

const DashboardPage: React.FC = () => {
  const { productos, estanteItems: localItems, setEstanteItems: setLocalItems, computeEstadoItem } = useStockContext();

  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(new Date());
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'NORMAL' | 'ALERTA' | 'AGOTADO'>('ALL');

  // Derived grouped view
  const estantes = useMemo(() => agruparEstantes(localItems), [localItems]);

  // ── Modal: Añadir módulo ──────────────────────────────────────────────────
  const [showAddModule, setShowAddModule] = useState(false);
  const [addZona, setAddZona] = useState('ZA');
  const [addModuloNum, setAddModuloNum] = useState('');
  const [addNiveles, setAddNiveles] = useState(3);
  const [addError, setAddError] = useState('');

  // ── Modal: Editar / Asignar nivel ─────────────────────────────────────────
  const [editingItem, setEditingItem] = useState<EstanteItem | null>(null);
  const [editForm, setEditForm] = useState<{ producto: string; stock: string; estado: EstanteItem['estado'] }>({
    producto: '', stock: '0', estado: 'NORMAL',
  });
  const [editSuggestions, setEditSuggestions] = useState<{ nombre: string; codigo: string }[]>([]);

  // ── Modal: Confirmar borrado de módulo ────────────────────────────────────
  const [deletingModulo, setDeletingModulo] = useState<string | null>(null);

  // ── Modal: Mover artículo entre estantes ──────────────────────────────────
  const [movingItem, setMovingItem] = useState<EstanteItem | null>(null);
  const [moveDestino, setMoveDestino] = useState('');
  const [moveCantidad, setMoveCantidad] = useState('');
  const [moveError, setMoveError] = useState('');

  // ── Fetch backend ─────────────────────────────────────────────────────────
  const fetchEstantes = useCallback(async () => {
    try {
      const datos = await estantesApi.getAll();
      setLocalItems(datos);
      setIsConnected(true);
      setLastUpdate(new Date());
    } catch {
      setIsConnected(false);
      setLastUpdate(new Date());
    }
  }, []);

  useEffect(() => {
    fetchEstantes();
    const interval = setInterval(fetchEstantes, 30000);
    return () => clearInterval(interval);
  }, [fetchEstantes]);

  // ── Handlers: Añadir módulo ───────────────────────────────────────────────
  async function handleAddModule() {
    const num = addModuloNum.trim().toUpperCase() || 'M01';
    const moduloId = `EST-${addZona}-${num}`;
    if (estantes[moduloId]) { setAddError('Ese módulo ya existe'); return; }
    const newItems: EstanteItem[] = Array.from({ length: addNiveles }, (_, i) => ({
      codigo_ubicacion: `${moduloId}-N${i + 1}`,
      producto: '(vacío)',
      nivel: `Nivel ${i + 1}`,
      stock: 0,
      estado: 'AGOTADO' as const,
    }));
    // Optimistic
    setLocalItems(prev => [...prev, ...newItems]);
    setShowAddModule(false);
    setAddModuloNum('');
    setAddNiveles(3);
    setAddError('');
    try {
      const created = await estantesApi.createModulo(addZona, moduloId, addNiveles);
      if (Array.isArray(created) && created.length > 0) {
        setLocalItems(prev => [
          ...prev.filter(i => !newItems.some(n => n.codigo_ubicacion === i.codigo_ubicacion)),
          ...created,
        ]);
      }
    } catch { /* keep optimistic */ }
  }

  async function handleAddNivel(moduloId: string) {
    const { codigo, nivel } = nextNivelCode(moduloId, localItems);
    const newItem: EstanteItem = { codigo_ubicacion: codigo, producto: '(vacío)', nivel, stock: 0, estado: 'AGOTADO' };
    setLocalItems(prev => [...prev, newItem]);
    try {
      const created = await estantesApi.create({ codigo_ubicacion: codigo, producto: '(vacío)', nivel, stock: 0, estado: 'AGOTADO' });
      setLocalItems(prev => prev.map(i => i.codigo_ubicacion === codigo ? created : i));
    } catch { /* keep optimistic */ }
  }

  async function handleDeleteModulo() {
    if (!deletingModulo) return;
    setLocalItems(prev => prev.filter(i => moduloOf(i) !== deletingModulo));
    setDeletingModulo(null);
    try {
      await estantesApi.removeModulo(deletingModulo);
    } catch { /* keep optimistic */ }
  }

  // ── Handlers: Editar nivel ────────────────────────────────────────────────
  function openEditNivel(item: EstanteItem) {
    setEditingItem(item);
    setEditForm({ producto: item.producto, stock: String(item.stock), estado: item.estado });
    setEditSuggestions([]);
  }

  function handleEditSuggestion(term: string) {
    if (!term) { setEditSuggestions([]); return; }
    const lower = term.toLowerCase();
    setEditSuggestions(
      productos
        .filter(p => p.nombre.toLowerCase().includes(lower) || p.codigo.toLowerCase().includes(lower))
        .slice(0, 6)
        .map(p => ({ nombre: p.nombre, codigo: p.codigo }))
    );
  }

  async function handleSaveNivel() {
    if (!editingItem) return;
    const stock = Number(editForm.stock) || 0;
    const productoFinal = stock === 0 ? '(vacío)' : (editForm.producto || '(vacío)');
    const updated = {
      ...editingItem,
      producto: productoFinal,
      stock,
      estado: computeEstadoItem(stock, productoFinal),
    };
    setLocalItems(prev => prev.map(i =>
      i.codigo_ubicacion === editingItem.codigo_ubicacion ? updated : i,
    ));
    setEditingItem(null);
    try {
      await estantesApi.update(editingItem.codigo_ubicacion, {
        producto: updated.producto,
        stock: updated.stock,
        estado: updated.estado,
      });
    } catch { /* keep optimistic */ }
  }

  async function handleDeleteNivel(codigo: string) {
    setLocalItems(prev => prev.filter(i => i.codigo_ubicacion !== codigo));
    try {
      await estantesApi.remove(codigo);
    } catch { /* keep optimistic */ }
  }

  // ── Handlers: Mover artículo ──────────────────────────────────────────────
  function openMoveNivel(item: EstanteItem) {
    setMovingItem(item);
    setMoveDestino('');
    setMoveCantidad(String(item.stock));
    setMoveError('');
  }

  async function handleMoveNivel() {
    if (!movingItem) return;
    const cantidad = Number(moveCantidad);
    if (!moveDestino) { setMoveError('Selecciona una ubicación de destino'); return; }
    if (!cantidad || cantidad <= 0) { setMoveError('Ingresa una cantidad válida'); return; }
    if (cantidad > movingItem.stock) { setMoveError('La cantidad supera el stock disponible'); return; }

    const destItem = localItems.find(i => i.codigo_ubicacion === moveDestino);
    if (!destItem) { setMoveError('Ubicación de destino no encontrada'); return; }
    if (destItem.producto !== '(vacío)' && destItem.producto !== movingItem.producto) {
      setMoveError(`El destino ya tiene "${destItem.producto}". Sólo puedes mover al mismo artículo o a un espacio vacío.`);
      return;
    }

    const newSourceStock = movingItem.stock - cantidad;
    const updatedSource: EstanteItem = {
      ...movingItem,
      stock: newSourceStock,
      producto: newSourceStock === 0 ? '(vacío)' : movingItem.producto,
      estado: computeEstadoItem(newSourceStock, newSourceStock === 0 ? '(vacío)' : movingItem.producto),
    };
    const newDestStock = destItem.stock + cantidad;
    const updatedDest: EstanteItem = {
      ...destItem,
      stock: newDestStock,
      producto: movingItem.producto,
      estado: computeEstadoItem(newDestStock, movingItem.producto),
    };

    // Optimistic update
    setLocalItems(prev => prev.map(i => {
      if (i.codigo_ubicacion === movingItem.codigo_ubicacion) return updatedSource;
      if (i.codigo_ubicacion === moveDestino) return updatedDest;
      return i;
    }));
    setMovingItem(null);
    try {
      await Promise.all([
        estantesApi.update(movingItem.codigo_ubicacion, {
          producto: updatedSource.producto, stock: updatedSource.stock, estado: updatedSource.estado,
        }),
        estantesApi.update(moveDestino, {
          producto: updatedDest.producto, stock: updatedDest.stock, estado: updatedDest.estado,
        }),
      ]);
    } catch { /* keep optimistic state */ }
  }

  // ── Helpers UI ────────────────────────────────────────────────────────────
  function estadoStyles(estado: string) {
    if (estado === 'ALERTA')  return 'bg-amber-950/80 border-amber-500 text-amber-300';
    if (estado === 'AGOTADO') return 'bg-rose-950/80 border-rose-500 text-rose-300';
    return 'bg-emerald-950/80 border-emerald-600 text-emerald-300';
  }
  function estadoBadge(estado: string) {
    if (estado === 'ALERTA')  return 'bg-amber-500/20 text-amber-400 border border-amber-500/40';
    if (estado === 'AGOTADO') return 'bg-rose-500/20 text-rose-400 border border-rose-500/40';
    return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40';
  }
  function estadoIcon(estado: string) {
    if (estado === 'ALERTA')  return 'warning';
    if (estado === 'AGOTADO') return 'do_not_disturb_on';
    return 'check_circle';
  }

  // ── Stats & filter ────────────────────────────────────────────────────────
  const allItems = localItems;
  const totalNormal  = allItems.filter(i => i.estado === 'NORMAL').length;
  const totalAlerta  = allItems.filter(i => i.estado === 'ALERTA').length;
  const totalAgotado = allItems.filter(i => i.estado === 'AGOTADO').length;
  const totalModulos = Object.keys(estantes).length;

  const estantesFiltrados: EstantesAgrupados = {};
  if (activeFilter === 'ALL') {
    Object.assign(estantesFiltrados, estantes);
  } else {
    Object.keys(estantes).forEach(key => {
      const items = estantes[key].filter(i => i.estado === activeFilter);
      if (items.length > 0) estantesFiltrados[key] = items;
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div>
      <style>{`
        .shelf-glow:hover { box-shadow: 0 0 20px rgba(99, 102, 241, 0.15); }
        @keyframes pulse-ring {
          0%   { box-shadow: 0 0 0 0 rgba(245,158,11,0.4); }
          70%  { box-shadow: 0 0 0 6px rgba(245,158,11,0); }
          100% { box-shadow: 0 0 0 0 rgba(245,158,11,0); }
        }
        .alerta-pulse { animation: pulse-ring 2s infinite; }
      `}</style>

      {/* Stats Bar */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-800/60">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-5xl">
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg px-4 py-3 flex items-center gap-3">
            <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '20px' }}>shelves</span>
            <div><p className="text-xs text-slate-500 uppercase tracking-wider">Módulos</p><p className="text-xl font-bold text-slate-100">{totalModulos}</p></div>
          </div>
          <div className="bg-emerald-950/40 border border-emerald-700/40 rounded-lg px-4 py-3 flex items-center gap-3">
            <span className="material-symbols-outlined text-emerald-400" style={{ fontSize: '20px' }}>check_circle</span>
            <div><p className="text-xs text-emerald-600 uppercase tracking-wider">Normal</p><p className="text-xl font-bold text-emerald-400">{totalNormal}</p></div>
          </div>
          <div className="bg-amber-950/40 border border-amber-700/40 rounded-lg px-4 py-3 flex items-center gap-3">
            <span className="material-symbols-outlined text-amber-400" style={{ fontSize: '20px' }}>warning</span>
            <div><p className="text-xs text-amber-600 uppercase tracking-wider">Alerta</p><p className="text-xl font-bold text-amber-400">{totalAlerta}</p></div>
          </div>
          <div className="bg-rose-950/40 border border-rose-700/40 rounded-lg px-4 py-3 flex items-center gap-3">
            <span className="material-symbols-outlined text-rose-400" style={{ fontSize: '20px' }}>do_not_disturb_on</span>
            <div><p className="text-xs text-rose-600 uppercase tracking-wider">Agotado</p><p className="text-xl font-bold text-rose-400">{totalAgotado}</p></div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-800/40 flex items-center gap-2 flex-wrap">
        <span className="text-xs text-slate-500 uppercase tracking-wider mr-1">Filtrar:</span>
        {(['ALL', 'NORMAL', 'ALERTA', 'AGOTADO'] as const).map(f => (
          <button key={f} onClick={() => setActiveFilter(f)}
            className={`px-3 py-1 text-xs font-medium rounded-md border transition-all uppercase tracking-wider ${
              activeFilter === f
                ? f === 'ALERTA'  ? 'bg-amber-500/20 text-amber-300 border-amber-500/60'
                : f === 'AGOTADO' ? 'bg-rose-500/20 text-rose-300 border-rose-500/60'
                : f === 'NORMAL'  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60'
                : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/60'
                : 'bg-transparent text-slate-500 border-slate-700 hover:border-slate-500 hover:text-slate-300'
            }`}>
            {f === 'ALL' ? 'Todos' : f}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => { setAddZona('ZA'); setAddModuloNum(''); setAddNiveles(3); setAddError(''); setShowAddModule(true); }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded-md transition-colors"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>add</span>
            Añadir estante
          </button>
          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-700">
            <span className={`h-2 w-2 rounded-full ${isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
            <span className="text-xs text-slate-500">{isConnected ? 'En línea' : 'Demo'}</span>
          </div>
          {lastUpdate && (
            <span className="text-[11px] text-slate-600 font-mono hidden sm:block">{lastUpdate.toLocaleTimeString('es-ES')}</span>
          )}
          <button onClick={fetchEstantes}
            className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-400 hover:text-slate-100 border border-slate-700 hover:border-slate-500 rounded-md transition-all">
            <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>refresh</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-4 sm:p-6">
        {!isConnected && (
          <div className="mb-5 flex items-center gap-2.5 bg-red-950/40 border border-red-700/40 rounded-lg px-4 py-2.5 max-w-xl text-xs text-red-400">
            <span className="material-symbols-outlined flex-shrink-0" style={{ fontSize: '15px' }}>wifi_off</span>
            <span>Sin conexión con el servidor. Verifica que el backend esté corriendo en <span className="font-mono">localhost:3000</span>.</span>
            <button onClick={fetchEstantes} className="ml-auto text-red-300 hover:text-red-100 font-medium">Reintentar</button>
          </div>
        )}

        {Object.keys(estantesFiltrados).length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <span className="material-symbols-outlined text-slate-600 mb-4" style={{ fontSize: '48px' }}>shelves</span>
            <p className="text-slate-400 font-medium">No hay estantes{activeFilter !== 'ALL' ? ` con estado "${activeFilter}"` : ''}</p>
            {activeFilter !== 'ALL' && (
              <button onClick={() => setActiveFilter('ALL')} className="mt-3 text-xs text-indigo-400 hover:underline">Ver todos</button>
            )}
          </div>
        )}

        {/* Shelf Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {Object.entries(estantesFiltrados).map(([moduloId, niveles]) => (
            <div key={moduloId} className="bg-slate-800/60 rounded-xl border border-slate-700/60 shadow-xl overflow-hidden shelf-glow transition-all">
              {/* Module header */}
              <div className="bg-slate-900/60 px-4 py-3 border-b border-slate-700/40 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '16px' }}>shelves</span>
                  <span className="text-sm font-bold text-slate-200 font-mono">{moduloId}</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] bg-slate-700/60 border border-slate-600/40 px-2 py-0.5 rounded text-slate-400 uppercase tracking-widest mr-1">
                    {estantes[moduloId]?.length ?? 0} niv.
                  </span>
                  <button
                    onClick={() => setDeletingModulo(moduloId)}
                    title="Eliminar módulo"
                    className="p-1 text-slate-600 hover:text-rose-400 hover:bg-rose-950/40 rounded transition-colors"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>delete</span>
                  </button>
                </div>
              </div>

              {/* Levels */}
              <div className="p-3 space-y-2 bg-amber-900/5">
                <div className="h-1 bg-gradient-to-r from-amber-800/60 via-amber-700/40 to-amber-800/60 rounded-full mx-1 mb-3" />
                {niveles.map(item => (
                  <div
                    key={item.codigo_ubicacion}
                    className={`border-2 rounded-lg p-3 flex justify-between items-center transition-all group ${estadoStyles(item.estado)} ${item.estado === 'ALERTA' ? 'alerta-pulse' : ''}`}
                  >
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-mono block tracking-widest text-slate-500 font-semibold">
                        [ {item.codigo_ubicacion} ]
                      </span>
                      <span className="text-sm font-semibold text-slate-100 block truncate mt-0.5">
                        {item.producto}
                      </span>
                    </div>
                    <div className="text-right ml-3 flex-shrink-0 flex flex-col items-end gap-1">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-1 ${estadoBadge(item.estado)}`}>
                        <span className="material-symbols-outlined" style={{ fontSize: '10px' }}>{estadoIcon(item.estado)}</span>
                        {item.estado}
                      </span>
                      <span className="text-xs text-slate-400">{item.nivel}</span>
                      <span className="text-base font-bold text-slate-100">
                        {item.stock} <span className="text-xs font-normal text-slate-500">uds</span>
                      </span>
                      <div className="flex items-center gap-1 mt-0.5 opacity-0 group-hover:opacity-100 transition-all">
                        <button
                          onClick={() => openMoveNivel(item)}
                          title="Mover artículo"
                          className="p-0.5 text-slate-600 hover:text-violet-400 hover:bg-violet-950/40 rounded"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>move_down</span>
                        </button>
                        <button
                          onClick={() => openEditNivel(item)}
                          title="Editar artículo"
                          className="p-0.5 text-slate-600 hover:text-indigo-400 hover:bg-indigo-950/40 rounded"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>edit</span>
                        </button>
                        <button
                          onClick={() => handleDeleteNivel(item.codigo_ubicacion)}
                          title="Eliminar nivel"
                          className="p-0.5 text-slate-600 hover:text-rose-400 hover:bg-rose-950/40 rounded"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                <div className="h-1.5 bg-gradient-to-r from-amber-900/80 via-amber-800/60 to-amber-900/80 rounded-sm mx-1 mt-3" />
              </div>

              {/* Add level footer */}
              <button
                onClick={() => handleAddNivel(moduloId)}
                className="w-full flex items-center justify-center gap-1.5 py-2 text-xs text-slate-600 hover:text-indigo-400 hover:bg-indigo-950/20 border-t border-slate-700/40 transition-colors"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>add</span>
                Añadir nivel
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* ── Modal: Añadir módulo ────────────────────────────────────────── */}
      {showAddModule && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/60">
              <div className="flex items-center gap-3">
                <div className="p-1.5 bg-indigo-600/20 rounded-lg">
                  <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '18px' }}>add_box</span>
                </div>
                <h3 className="text-base font-bold text-slate-100">Añadir módulo de estante</h3>
              </div>
              <button onClick={() => setShowAddModule(false)} className="p-1 text-slate-500 hover:text-slate-100 transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
              </button>
            </div>
            <div className="px-5 py-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Zona</label>
                  <select
                    value={addZona}
                    onChange={e => setAddZona(e.target.value)}
                    className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    {ZONAS.map(z => <option key={z} value={z}>{z}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">N° Módulo</label>
                  <input
                    type="text"
                    placeholder="M01"
                    value={addModuloNum}
                    onChange={e => { setAddModuloNum(e.target.value); setAddError(''); }}
                    className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono text-indigo-300 placeholder-slate-600 focus:outline-none focus:border-indigo-500 uppercase"
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-medium text-slate-300">Número de niveles</label>
                  <span className="text-xs font-mono text-indigo-400">{addNiveles}</span>
                </div>
                <input
                  type="range" min={1} max={8} value={addNiveles}
                  onChange={e => setAddNiveles(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
                <div className="flex justify-between text-[10px] text-slate-600 mt-0.5">
                  <span>1</span><span>8</span>
                </div>
              </div>
              <div className="bg-slate-900/40 border border-slate-700/40 rounded-lg p-3">
                <p className="text-[11px] text-slate-500 font-mono">
                  Código: <span className="text-indigo-400">EST-{addZona}-{addModuloNum.toUpperCase() || 'M??'}-N1…N{addNiveles}</span>
                </p>
              </div>
              {addError && <p className="text-xs text-rose-400">{addError}</p>}
            </div>
            <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-700/60">
              <button onClick={() => setShowAddModule(false)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-slate-100 border border-slate-700 rounded-lg transition-colors">
                Cancelar
              </button>
              <button onClick={handleAddModule}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>add</span>
                Crear módulo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Editar nivel / asignar artículo ─────────────────────── */}
      {editingItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/60">
              <div>
                <h3 className="text-base font-bold text-slate-100">Editar ubicación</h3>
                <p className="text-xs font-mono text-slate-500 mt-0.5">{editingItem.codigo_ubicacion}</p>
              </div>
              <button onClick={() => setEditingItem(null)} className="p-1 text-slate-500 hover:text-slate-100 transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
              </button>
            </div>
            <div className="px-5 py-4 space-y-4">
              {/* Producto con autocomplete */}
              <div className="relative">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Artículo — buscar por nombre o código</label>
                <input
                  type="text"
                  value={editForm.producto}
                  onChange={e => { setEditForm(prev => ({ ...prev, producto: e.target.value })); handleEditSuggestion(e.target.value); }}
                  placeholder="Nombre, código o EAN…"
                  className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
                {editSuggestions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-slate-900 border border-slate-700 rounded-lg shadow-xl z-10 overflow-hidden">
                    {editSuggestions.map(s => (
                      <button key={s.codigo}
                        onClick={() => { setEditForm(prev => ({ ...prev, producto: s.nombre })); setEditSuggestions([]); }}
                        className="w-full text-left px-3 py-2 hover:bg-slate-800 transition-colors flex items-center gap-2">
                        <span className="font-mono text-[11px] text-indigo-400 bg-indigo-950/40 px-1.5 py-0.5 rounded shrink-0">{s.codigo}</span>
                        <span className="text-sm text-slate-300 truncate">{s.nombre}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Stock + Estado auto-calculado */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Stock</label>
                  <input
                    type="number" min="0"
                    value={editForm.stock}
                    onChange={e => setEditForm(prev => ({ ...prev, stock: e.target.value }))}
                    className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Estado (automático)</label>
                  {(() => {
                    const auto = computeEstadoItem(Number(editForm.stock) || 0, editForm.producto);
                    const cls = auto === 'ALERTA' ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                      : auto === 'AGOTADO' ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                      : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
                    const icon = auto === 'ALERTA' ? 'warning' : auto === 'AGOTADO' ? 'do_not_disturb_on' : 'check_circle';
                    return (
                      <div className={`flex items-center gap-1.5 border rounded-lg px-3 py-2 text-sm font-bold ${cls}`}>
                        <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>{icon}</span>
                        {auto}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-700/60">
              <button onClick={() => setEditingItem(null)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-slate-100 border border-slate-700 rounded-lg transition-colors">
                Cancelar
              </button>
              <button onClick={handleSaveNivel}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>save</span>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Mover artículo entre ubicaciones ───────────────────── */}
      {movingItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/60">
              <div className="flex items-center gap-3">
                <div className="p-1.5 bg-violet-600/20 rounded-lg">
                  <span className="material-symbols-outlined text-violet-400" style={{ fontSize: '18px' }}>move_down</span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-100">Mover artículo</h3>
                  <p className="text-xs font-mono text-slate-500 mt-0.5">{movingItem.codigo_ubicacion}</p>
                </div>
              </div>
              <button onClick={() => setMovingItem(null)} className="p-1 text-slate-500 hover:text-slate-100 transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
              </button>
            </div>
            <div className="px-5 py-4 space-y-4">
              {/* Origen info */}
              <div className="bg-slate-900/50 border border-slate-700/40 rounded-lg p-3 flex items-center gap-3">
                <span className="material-symbols-outlined text-violet-400 flex-shrink-0" style={{ fontSize: '18px' }}>shelves</span>
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 mb-0.5">Origen</p>
                  <p className="text-sm font-semibold text-slate-100 truncate">{movingItem.producto}</p>
                  <p className="text-xs font-mono text-slate-400">{movingItem.stock} uds · {movingItem.nivel}</p>
                </div>
              </div>

              {/* Destino */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Ubicación destino</label>
                <select
                  value={moveDestino}
                  onChange={e => { setMoveDestino(e.target.value); setMoveError(''); }}
                  className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-violet-500"
                >
                  <option value="">— Seleccionar ubicación —</option>
                  {Object.entries(estantes).map(([modId, niveles]) => (
                    <optgroup key={modId} label={modId}>
                      {niveles
                        .filter(n => n.codigo_ubicacion !== movingItem.codigo_ubicacion)
                        .map(n => (
                          <option key={n.codigo_ubicacion} value={n.codigo_ubicacion}>
                            {n.codigo_ubicacion} — {n.producto === '(vacío)' ? 'vacío' : n.producto} ({n.stock} uds)
                          </option>
                        ))
                      }
                    </optgroup>
                  ))}
                </select>
              </div>

              {/* Cantidad */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-medium text-slate-300">Cantidad a mover</label>
                  <span className="text-xs text-slate-500">máx. {movingItem.stock}</span>
                </div>
                <input
                  type="number"
                  min={1}
                  max={movingItem.stock}
                  value={moveCantidad}
                  onChange={e => { setMoveCantidad(e.target.value); setMoveError(''); }}
                  className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-violet-500"
                />
              </div>

              {/* Preview */}
              {moveDestino && Number(moveCantidad) > 0 && Number(moveCantidad) <= movingItem.stock && (() => {
                const dest = localItems.find(i => i.codigo_ubicacion === moveDestino);
                const cant = Number(moveCantidad);
                return dest ? (
                  <div className="bg-slate-900/40 border border-slate-700/40 rounded-lg p-3 text-xs space-y-1 text-slate-400">
                    <p>
                      <span className="text-slate-500">Origen:</span>{' '}
                      <span className="font-mono text-slate-300">{movingItem.codigo_ubicacion}</span>{' '}
                      {movingItem.stock} → <span className="text-rose-300">{movingItem.stock - cant}</span> uds
                    </p>
                    <p>
                      <span className="text-slate-500">Destino:</span>{' '}
                      <span className="font-mono text-slate-300">{moveDestino}</span>{' '}
                      {dest.stock} → <span className="text-emerald-300">{dest.stock + cant}</span> uds
                    </p>
                  </div>
                ) : null;
              })()}

              {moveError && (
                <p className="text-xs text-rose-400 flex items-center gap-1.5">
                  <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>error</span>
                  {moveError}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-700/60">
              <button onClick={() => setMovingItem(null)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-slate-100 border border-slate-700 rounded-lg transition-colors">
                Cancelar
              </button>
              <button onClick={handleMoveNivel}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-violet-600 hover:bg-violet-500 text-white rounded-lg transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>move_down</span>
                Mover
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Confirmar borrado de módulo ─────────────────────────── */}
      {deletingModulo && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-xs p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-rose-950/60 rounded-lg">
                <span className="material-symbols-outlined text-rose-400" style={{ fontSize: '20px' }}>delete_forever</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-100">Eliminar módulo</h3>
                <p className="text-xs text-slate-400">Se eliminan todos sus niveles</p>
              </div>
            </div>
            <p className="text-sm text-slate-300 mb-1">
              ¿Eliminar el módulo <span className="font-mono text-indigo-300">{deletingModulo}</span> y sus{' '}
              <span className="font-semibold">{estantes[deletingModulo]?.length ?? 0}</span> nivel(es)?
            </p>
            <p className="text-xs text-slate-500 mb-5">Esta acción no se puede deshacer.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeletingModulo(null)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-slate-100 border border-slate-700 rounded-lg transition-colors">
                Cancelar
              </button>
              <button onClick={handleDeleteModulo}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-rose-700 hover:bg-rose-600 text-white rounded-lg transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>delete</span>
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
