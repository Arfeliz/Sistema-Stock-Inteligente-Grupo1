import React, { useState, useEffect } from 'react';
import { productosApi, alertasApi, type ApiProducto, type ApiAlertaConfig } from '../services/api';

const DEFAULT_CONFIG = (productoId: string): ApiAlertaConfig => ({
  productoId,
  umbralAlerta: 20,
  umbralAgotado: 5,
  notificacionEmail: false,
  notificacionSonido: true,
});

const AlertasPage: React.FC = () => {
  const [productos, setProductos]         = useState<ApiProducto[]>([]);
  const [alertasConfig, setAlertasConfig] = useState<Record<string, ApiAlertaConfig>>({});
  const [loading, setLoading]             = useState(true);
  const [guardados, setGuardados]         = useState<Set<string>>(new Set());
  const [savingId, setSavingId]           = useState<string | null>(null);
  const [filtro, setFiltro]               = useState('');

  // Toast
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    Promise.all([productosApi.getAll(), alertasApi.getAll()])
      .then(([prods, alertas]) => {
        setProductos(prods);
        const map: Record<string, ApiAlertaConfig> = {};
        alertas.forEach((a: ApiAlertaConfig) => { map[a.productoId] = a; });
        // ensure every product has a config entry
        prods.forEach(p => {
          if (!map[p.id]) map[p.id] = DEFAULT_CONFIG(p.id);
        });
        setAlertasConfig(map);
      })
      .catch(() => {
        // Fallback: empty state
      })
      .finally(() => setLoading(false));
  }, []);

  const handleChangeAlerta = (
    productoId: string,
    field: keyof ApiAlertaConfig,
    value: number | boolean,
  ) => {
    setAlertasConfig(prev => ({
      ...prev,
      [productoId]: { ...prev[productoId], [field]: value },
    }));
    setGuardados(prev => {
      const s = new Set(prev);
      s.delete(productoId);
      return s;
    });
  };

  const handleSaveProducto = async (productoId: string) => {
    const config = alertasConfig[productoId];
    if (!config) return;
    setSavingId(productoId);
    try {
      await alertasApi.update(productoId, config);
      setGuardados(prev => new Set(prev).add(productoId));
      showToast('Configuración guardada');
      setTimeout(() => setGuardados(prev => {
        const s = new Set(prev); s.delete(productoId); return s;
      }), 2000);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error al guardar', false);
    } finally {
      setSavingId(null);
    }
  };

  const productosFiltrados = productos.filter(p =>
    !filtro ||
    p.nombre.toLowerCase().includes(filtro.toLowerCase()) ||
    p.codigo.toLowerCase().includes(filtro.toLowerCase())
  );

  return (
    <div className="p-4 sm:p-6 max-w-4xl">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-[60] flex items-center gap-2 px-4 py-3 rounded-lg border shadow-xl text-sm font-medium ${toast.ok ? 'bg-emerald-900/90 border-emerald-600/60 text-emerald-200' : 'bg-rose-900/90 border-rose-600/60 text-rose-200'}`}>
          <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>{toast.ok ? 'check_circle' : 'error'}</span>
          {toast.msg}
        </div>
      )}

      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-100">Configuración de Alertas por Producto</h2>
        <p className="text-xs text-slate-500 mt-0.5">Configura umbrales y notificaciones independientes para cada producto</p>
      </div>

      {/* BÃºsqueda */}
      <div className="mb-6">
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" style={{ fontSize: '18px' }}>search</span>
          <input
            type="text"
            placeholder="Buscar por nombre o código..."
            value={filtro}
            onChange={e => setFiltro(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 gap-2 text-slate-500">
          <span className="material-symbols-outlined animate-spin" style={{ fontSize: '22px' }}>sync</span>
          <span className="text-sm">Cargando productos…</span>
        </div>
      ) : (
        <div className="space-y-4">
          {productosFiltrados.length === 0 ? (
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-8 text-center">
              <p className="text-slate-400">No se encontraron productos</p>
            </div>
          ) : (
            productosFiltrados.map(producto => {
              const config = alertasConfig[producto.id] ?? DEFAULT_CONFIG(producto.id);
              const esGuardado = guardados.has(producto.id);
              const isSaving = savingId === producto.id;

              return (
                <div key={producto.id} className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">{producto.nombre}</h3>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-xs text-slate-500 font-mono">{producto.codigo}</span>
                        <span className="text-xs text-slate-600">·</span>
                        <span className="text-xs text-slate-500">{producto.categoria}</span>
                        <span className="text-xs text-slate-600">·</span>
                        <span className="text-xs text-slate-500">{producto.unidad}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {/* Umbral ALERTA */}
                    <div className="bg-slate-900/40 rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-amber-400" style={{ fontSize: '16px' }}>warning</span>
                        <span className="text-xs text-slate-300">Umbral de alerta</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="range" min={1} max={100}
                          value={config.umbralAlerta}
                          onChange={e => handleChangeAlerta(producto.id, 'umbralAlerta', Number(e.target.value))}
                          className="flex-1 accent-amber-400"
                        />
                        <span className="w-12 text-center bg-slate-900 border border-amber-700/40 rounded py-1 text-amber-400 font-bold text-xs">
                          {config.umbralAlerta}
                        </span>
                      </div>
                    </div>

                    {/* Umbral AGOTADO */}
                    <div className="bg-slate-900/40 rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-rose-400" style={{ fontSize: '16px' }}>do_not_disturb_on</span>
                        <span className="text-xs text-slate-300">Umbral de agotado</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="range" min={0} max={50}
                          value={config.umbralAgotado}
                          onChange={e => handleChangeAlerta(producto.id, 'umbralAgotado', Number(e.target.value))}
                          className="flex-1 accent-rose-400"
                        />
                        <span className="w-12 text-center bg-slate-900 border border-rose-700/40 rounded py-1 text-rose-400 font-bold text-xs">
                          {config.umbralAgotado}
                        </span>
                      </div>
                    </div>

                    {/* Notificaciones */}
                    <div className="bg-slate-900/40 rounded-lg p-3">
                      <span className="text-xs text-slate-300 block mb-2">Notificaciones</span>
                      <div className="space-y-2">
                        {([
                          { key: 'notificacionSonido', label: 'Sonora', icon: 'volume_up' },
                          { key: 'notificacionEmail',  label: 'Email',  icon: 'mail' },
                        ] as const).map(({ key, label, icon }) => (
                          <div key={key} className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-slate-400" style={{ fontSize: '14px' }}>{icon}</span>
                              <span className="text-xs text-slate-300">{label}</span>
                            </div>
                            <button
                              onClick={() => handleChangeAlerta(producto.id, key, !config[key])}
                              className={`relative w-8 h-5 rounded-full transition-colors ${config[key] ? 'bg-indigo-600' : 'bg-slate-700'}`}
                            >
                              <span className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 bg-white rounded-full shadow transition-transform ${config[key] ? 'translate-x-3' : ''}`} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Guardar */}
                  <button
                    onClick={() => handleSaveProducto(producto.id)}
                    disabled={isSaving}
                    className={`mt-4 w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-all disabled:opacity-60 ${
                      esGuardado
                        ? 'bg-emerald-600 text-white'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    }`}
                  >
                    {isSaving && <span className="material-symbols-outlined animate-spin" style={{ fontSize: '14px' }}>sync</span>}
                    <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>{esGuardado ? 'check' : 'save'}</span>
                    {esGuardado ? 'Guardado' : 'Guardar configuración'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default AlertasPage;
