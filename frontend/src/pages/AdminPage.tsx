import React, { useState, useEffect } from 'react';
import { useAuthContext } from '../context/AuthContext';
import { adminApi, type ApiUser, type AuditEntry } from '../services/api';

// ── Local types ────────────────────────────────────────────────────────────────
interface UserFormData {
  operatorId: string;
  name: string;
  email: string;
  role: ApiUser['role'];
  zona: string;
  estado: ApiUser['estado'];
  password: string;
}

const FORM_EMPTY: UserFormData = {
  operatorId: '', name: '', email: '',
  role: 'operator', zona: '', estado: 'activo', password: '',
};

const DEFAULT_PERMISSIONS: Record<ApiUser['role'], string[]> = {
  admin:    ['productos','estantes','alertas','usuarios','reportes','configuracion'],
  operator: ['productos','estantes','alertas'],
  viewer:   ['productos'],
};

// ── Badge helpers ──────────────────────────────────────────────────────────────
type Tab = 'usuarios' | 'configuracion' | 'auditoria' | 'sistema';

const rolBadge = (rol: ApiUser['role']) => {
  if (rol === 'admin')    return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40';
  if (rol === 'operator') return 'bg-amber-500/20  text-amber-300  border-amber-500/40';
  return                         'bg-slate-700/50  text-slate-300  border-slate-600/40';
};

const estadoBadge = (estado: ApiUser['estado']) => {
  if (estado === 'activo') return 'bg-emerald-500/20 text-emerald-300';
  return                          'bg-rose-500/20    text-rose-300';
};

const auditResultStyle = (r: AuditEntry['resultado']) =>
  r === 'exitoso' ? 'text-emerald-400' : 'text-rose-400';
const auditResultIcon  = (r: AuditEntry['resultado']) =>
  r === 'exitoso' ? 'check_circle' : 'cancel';

// ── Component ──────────────────────────────────────────────────────────────────
const AdminPage: React.FC = () => {
  const { user } = useAuthContext();
  const [activeTab, setActiveTab] = useState<Tab>('usuarios');

  // ── Data ────────────────────────────────────────────────────────────────────
  const [users, setUsers]       = useState<ApiUser[]>([]);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userSearch,  setUserSearch]  = useState('');
  const [auditSearch, setAuditSearch] = useState('');

  // ── Toast ───────────────────────────────────────────────────────────────────
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  // ── User modal ──────────────────────────────────────────────────────────────
  const [showModal,    setShowModal]    = useState(false);
  const [editingUser,  setEditingUser]  = useState<ApiUser | null>(null);
  const [form,         setForm]         = useState<UserFormData>(FORM_EMPTY);
  const [formErrors,   setFormErrors]   = useState<Partial<UserFormData>>({});
  const [saving,       setSaving]       = useState(false);

  // ── Delete modal ─────────────────────────────────────────────────────────────
  const [pendingDelete, setPendingDelete] = useState<ApiUser | null>(null);
  const [deleting,      setDeleting]      = useState(false);

  // ── Security toggles ─────────────────────────────────────────────────────────
  const [security, setSecurity] = useState({
    twoFactor:    false,
    multiSession: true,
    logFailed:    true,
    autoExpire:   true,
  });

  // ── Load data ────────────────────────────────────────────────────────────────
  useEffect(() => {
    setLoadingUsers(true);
    adminApi.getUsers()
      .then(data => setUsers(data))
      .catch(() => setUsers([]))
      .finally(() => setLoadingUsers(false));
    adminApi.getAudit()
      .then(data => setAuditLog(data))
      .catch(() => setAuditLog([]));
  }, []);

  // Quick-check role guard (layout also checks, but defensive)
  if (user?.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <span className="material-symbols-outlined text-rose-400 mb-3" style={{ fontSize: '48px' }}>block</span>
        <p className="text-slate-300 font-semibold text-lg">Acceso restringido</p>
        <p className="text-slate-500 text-sm mt-1">Solo los administradores pueden ver este panel.</p>
      </div>
    );
  }

  const filteredUsers = users.filter(u =>
    u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.operatorId.toLowerCase().includes(userSearch.toLowerCase())
  );

  const filteredAudit = auditLog.filter(a =>
    a.usuario.toLowerCase().includes(auditSearch.toLowerCase()) ||
    a.accion.toLowerCase().includes(auditSearch.toLowerCase()) ||
    a.recurso.toLowerCase().includes(auditSearch.toLowerCase())
  );

  // ── Handlers ─────────────────────────────────────────────────────────────────
  function openNew() {
    setEditingUser(null);
    setForm(FORM_EMPTY);
    setFormErrors({});
    setShowModal(true);
  }

  function openEdit(u: ApiUser) {
    setEditingUser(u);
    setForm({ operatorId: u.operatorId, name: u.name, email: u.email,
              role: u.role, zona: u.zona, estado: u.estado, password: '' });
    setFormErrors({});
    setShowModal(true);
  }

  function validateForm(): boolean {
    const errs: Partial<UserFormData> = {};
    if (!form.operatorId.trim()) errs.operatorId = 'Requerido';
    if (!form.name.trim())       errs.name       = 'Requerido';
    if (!form.email.trim())      errs.email      = 'Requerido';
    if (!editingUser && !form.password) errs.password = 'Requerido para nuevo usuario';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSaveUser() {
    if (!validateForm()) return;
    setSaving(true);
    try {
      if (editingUser) {
        const payload: Parameters<typeof adminApi.updateUser>[1] = {
          name: form.name, email: form.email, role: form.role,
          zona: form.zona, estado: form.estado,
        };
        if (form.password) payload.password = form.password;
        const updated = await adminApi.updateUser(editingUser.id, payload);
        setUsers(prev => prev.map(u => u.id === updated.id ? updated : u));
        showToast('Usuario actualizado');
      } else {
        const created = await adminApi.createUser({
          operatorId: form.operatorId, name: form.name, email: form.email,
          role: form.role, zona: form.zona, estado: form.estado,
          permissions: DEFAULT_PERMISSIONS[form.role],
          password: form.password,
        });
        setUsers(prev => [...prev, created]);
        showToast('Usuario creado');
      }
      setShowModal(false);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error al guardar', false);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleSuspend(u: ApiUser) {
    const newEstado = u.estado === 'activo' ? 'inactivo' : 'activo';
    try {
      const updated = await adminApi.updateUser(u.id, { estado: newEstado });
      setUsers(prev => prev.map(x => x.id === updated.id ? updated : x));
      showToast(`Usuario ${newEstado === 'activo' ? 'activado' : 'suspendido'}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error', false);
    }
  }

  async function handleDeleteUser() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await adminApi.deleteUser(pendingDelete.id);
      setUsers(prev => prev.filter(u => u.id !== pendingDelete.id));
      setPendingDelete(null);
      showToast('Usuario eliminado');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error al eliminar', false);
    } finally {
      setDeleting(false);
    }
  }

  function handleExportAudit() {
    const rows = [
      ['ID','Timestamp','Usuario','Accion','Recurso','IP','Resultado'],
      ...filteredAudit.map(e => [e.id, e.timestamp, e.usuario, e.accion, e.recurso, e.ip, e.resultado]),
    ];
    const csv  = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `audit_${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: 'usuarios',       label: 'Usuarios',       icon: 'group' },
    { key: 'configuracion',  label: 'Configuración',  icon: 'settings' },
    { key: 'auditoria',      label: 'Auditoría',      icon: 'policy' },
    { key: 'sistema',        label: 'Sistema',        icon: 'monitor_heart' },
  ];

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-[60] flex items-center gap-2 px-4 py-3 rounded-lg border shadow-xl text-sm font-medium ${toast.ok ? 'bg-emerald-900/90 border-emerald-600/60 text-emerald-200' : 'bg-rose-900/90 border-rose-600/60 text-rose-200'}`}>
          <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>{toast.ok ? 'check_circle' : 'error'}</span>
          {toast.msg}
        </div>
      )}

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600/20 rounded-lg border border-indigo-500/30">
            <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '22px' }}>admin_panel_settings</span>
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100">Panel de Administración</h1>
            <p className="text-xs text-slate-500 mt-0.5">Gestión de usuarios, configuración y auditoría del sistema</p>
          </div>
        </div>
        <span className="hidden sm:flex items-center gap-1.5 text-xs font-mono bg-indigo-950/50 border border-indigo-700/40 text-indigo-300 px-3 py-1.5 rounded-full">
          <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>shield</span>
          ADMIN: {user.name}
        </span>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Usuarios activos',   value: users.filter(u => u.estado === 'activo').length,   icon: 'person_check', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
          { label: 'Inactivos',          value: users.filter(u => u.estado === 'inactivo').length,  icon: 'person_off',   color: 'text-rose-400',    bg: 'bg-rose-500/10    border-rose-500/20' },
          { label: 'Eventos registrados',value: auditLog.length,                                   icon: 'event_note',   color: 'text-indigo-400',  bg: 'bg-indigo-500/10  border-indigo-500/20' },
          { label: 'Errores detectados', value: auditLog.filter(a => a.resultado === 'fallido').length, icon: 'error', color: 'text-amber-400',   bg: 'bg-amber-500/10   border-amber-500/20' },
        ].map(s => (
          <div key={s.label} className={`${s.bg} border rounded-xl p-4 flex items-center gap-3`}>
            <span className={`material-symbols-outlined ${s.color}`} style={{ fontSize: '26px' }}>{s.icon}</span>
            <div>
              <p className="text-2xl font-bold text-slate-100">{s.value}</p>
              <p className="text-xs text-slate-500 leading-tight">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 bg-slate-900/60 border border-slate-700/60 rounded-xl p-1 mb-5 overflow-x-auto">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === t.key
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Tab: Usuarios ── */}
      {activeTab === 'usuarios' && (
        <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-slate-700/40">
            <div className="relative flex-1 max-w-xs">
              <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" style={{ fontSize: '16px' }}>search</span>
              <input
                type="text"
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                placeholder="Buscar usuario…"
                className="w-full bg-slate-900/60 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              onClick={openNew}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>person_add</span>
              Nuevo usuario
            </button>
          </div>

          {/* Table */}
          {loadingUsers ? (
            <div className="flex items-center justify-center py-12 gap-2 text-slate-500">
              <span className="material-symbols-outlined animate-spin" style={{ fontSize: '22px' }}>sync</span>
              <span className="text-sm">Cargando usuarios…</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[500px]">
                <thead>
                  <tr className="bg-slate-900/40 text-left">
                    <th className="px-4 sm:px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">ID</th>
                    <th className="px-4 sm:px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Usuario</th>
                    <th className="px-4 sm:px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden md:table-cell">Rol</th>
                    <th className="px-4 sm:px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Estado</th>
                    <th className="px-4 sm:px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden lg:table-cell">Zona</th>
                    <th className="px-4 sm:px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/30">
                  {filteredUsers.map(u => (
                    <tr key={u.id} className="hover:bg-slate-700/20 transition-colors">
                      <td className="px-4 sm:px-5 py-3 font-mono text-xs text-slate-500">{u.operatorId}</td>
                      <td className="px-4 sm:px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center flex-shrink-0">
                            <span className="text-[10px] font-bold text-indigo-300">
                              {u.name.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium text-slate-200 text-xs sm:text-sm">{u.name}</p>
                            <p className="text-[11px] text-slate-500">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 sm:px-5 py-3 hidden md:table-cell">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border uppercase tracking-wider ${rolBadge(u.role)}`}>{u.role}</span>
                      </td>
                      <td className="px-4 sm:px-5 py-3">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider ${estadoBadge(u.estado)}`}>{u.estado}</span>
                      </td>
                      <td className="px-4 sm:px-5 py-3 text-xs text-slate-400 hidden lg:table-cell">{u.zona}</td>
                      <td className="px-4 sm:px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            title="Editar"
                            onClick={() => openEdit(u)}
                            className="p-1.5 text-slate-500 hover:text-indigo-400 hover:bg-indigo-950/40 rounded transition-colors"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>edit</span>
                          </button>
                          <button
                            title={u.estado === 'inactivo' ? 'Activar' : 'Suspender'}
                            onClick={() => handleToggleSuspend(u)}
                            disabled={u.id === user.id}
                            className="p-1.5 text-slate-500 hover:text-amber-400 hover:bg-amber-950/40 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>{u.estado === 'inactivo' ? 'check_circle' : 'block'}</span>
                          </button>
                          <button
                            title="Eliminar"
                            onClick={() => setPendingDelete(u)}
                            disabled={u.id === user.id}
                            className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-slate-500 text-sm">
                        {users.length === 0 ? 'Sin usuarios (backend desconectado)' : 'No se encontraron usuarios.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <div className="px-4 sm:px-5 py-3 border-t border-slate-700/40 text-xs text-slate-600">
            {filteredUsers.length} de {users.length} usuarios
          </div>
        </div>
      )}

      {/* ── Tab: Configuración ── */}
      {activeTab === 'configuracion' && (
        <div className="space-y-4">
          {/* Alertas */}
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-700/40">
              <span className="material-symbols-outlined text-amber-400" style={{ fontSize: '18px' }}>notifications_active</span>
              <h3 className="text-sm font-semibold text-slate-200">Alertas globales</h3>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Umbral de alerta por defecto (%)',  value: '20', hint: 'Porcentaje de stock mínimo para disparar alerta' },
                { label: 'Umbral de agotado por defecto (%)', value: '5',  hint: 'Porcentaje de stock mínimo para estado AGOTADO' },
                { label: 'Intervalo de revisión (min)',       value: '5',  hint: 'Cada cuántos minutos se evalúan las alertas' },
                { label: 'Email de notificaciones',          value: 'alertas@empresa.com', hint: 'Destinatario de alertas críticas' },
              ].map(field => (
                <div key={field.label} className="space-y-1">
                  <label className="text-xs font-medium text-slate-400">{field.label}</label>
                  <input
                    defaultValue={field.value}
                    className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                  <p className="text-[11px] text-slate-600">{field.hint}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Integraciones */}
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-700/40">
              <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '18px' }}>hub</span>
              <h3 className="text-sm font-semibold text-slate-200">Integraciones</h3>
            </div>
            <div className="divide-y divide-slate-700/30">
              {[
                { nombre: 'API Backend (REST)',    estado: true,  url: 'http://localhost:3000/api' },
                { nombre: 'Lector de códigos QR',  estado: true,  url: 'ws://localhost:8080/scanner' },
                { nombre: 'Servidor de email',     estado: false, url: 'smtp://mail.empresa.com:587' },
                { nombre: 'Base de datos (MySQL)', estado: true,  url: 'mysql://db:3306/wms_stock' },
              ].map(intg => (
                <div key={intg.nombre} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-200">{intg.nombre}</p>
                    <p className="text-[11px] font-mono text-slate-600 mt-0.5">{intg.url}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${intg.estado ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
                    <span className={`text-xs ${intg.estado ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {intg.estado ? 'Conectado' : 'Desconectado'}
                    </span>
                    <button className="ml-2 text-xs text-slate-500 hover:text-indigo-400 border border-slate-700 hover:border-indigo-600 px-2 py-0.5 rounded transition-colors">
                      Config
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Seguridad */}
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-700/40">
              <span className="material-symbols-outlined text-emerald-400" style={{ fontSize: '18px' }}>security</span>
              <h3 className="text-sm font-semibold text-slate-200">Seguridad</h3>
            </div>
            <div className="p-5 space-y-3">
              {[
                { key: 'twoFactor'    as const, label: 'Autenticación de dos factores (2FA)' },
                { key: 'multiSession' as const, label: 'Sesiones múltiples simultáneas' },
                { key: 'logFailed'   as const, label: 'Registro de accesos fallidos' },
                { key: 'autoExpire'  as const, label: 'Expiración automática de sesión' },
              ].map(opt => (
                <div key={opt.key} className="flex items-center justify-between py-2 border-b border-slate-700/30 last:border-0">
                  <span className="text-sm text-slate-300">{opt.label}</span>
                  <button
                    onClick={() => setSecurity(prev => ({ ...prev, [opt.key]: !prev[opt.key] }))}
                    className={`relative w-10 h-5 rounded-full transition-colors ${security[opt.key] ? 'bg-indigo-600' : 'bg-slate-700'}`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all shadow ${security[opt.key] ? 'left-5' : 'left-0.5'}`} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => showToast('Cambios descartados', true)}
              className="px-4 py-2 text-sm border border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200 rounded-lg transition-colors"
            >
              Descartar cambios
            </button>
            <button
              onClick={() => showToast('Configuración guardada')}
              className="px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>save</span>
              Guardar configuración
            </button>
          </div>
        </div>
      )}

      {/* ── Tab: Auditoría ── */}
      {activeTab === 'auditoria' && (
        <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-slate-700/40">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '17px' }}>policy</span>
              <h3 className="text-sm font-semibold text-slate-200">Registro de auditoría</h3>
              <span className="text-[11px] bg-slate-700/60 text-slate-400 px-2 py-0.5 rounded-full">{auditLog.length} eventos</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" style={{ fontSize: '14px' }}>search</span>
                <input
                  type="text"
                  value={auditSearch}
                  onChange={e => setAuditSearch(e.target.value)}
                  placeholder="Filtrar…"
                  className="bg-slate-900/60 border border-slate-700 rounded-lg pl-7 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 w-36 sm:w-44"
                />
              </div>
              <button
                onClick={handleExportAudit}
                className="flex items-center gap-1 px-3 py-1.5 text-xs border border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>download</span>
                Exportar CSV
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-700/20 max-h-[500px] overflow-y-auto">
            {filteredAudit.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                {auditLog.length === 0 ? 'Sin datos de auditoría (backend desconectado)' : 'No hay eventos que coincidan.'}
              </div>
            ) : filteredAudit.map(entry => (
              <div key={entry.id} className="flex items-start gap-3 px-4 sm:px-5 py-3 hover:bg-slate-700/20 transition-colors">
                <span className={`material-symbols-outlined mt-0.5 flex-shrink-0 ${auditResultStyle(entry.resultado)}`} style={{ fontSize: '16px' }}>
                  {auditResultIcon(entry.resultado)}
                </span>
                <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-x-4 gap-y-0.5">
                  <div>
                    <span className="text-xs font-mono text-indigo-300 bg-indigo-950/40 px-1.5 py-0.5 rounded mr-2">{entry.accion}</span>
                    <span className="text-sm text-slate-200">{entry.recurso}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono text-left sm:text-right whitespace-nowrap">{entry.timestamp}</div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="material-symbols-outlined" style={{ fontSize: '11px' }}>person</span>
                    {entry.usuario}
                    <span className="material-symbols-outlined" style={{ fontSize: '11px' }}>lan</span>
                    {entry.ip}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Tab: Sistema ── */}
      {activeTab === 'sistema' && (
        <div className="space-y-4">
          {/* Info cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { label: 'Versión del sistema',    value: 'WMS-Intelligent v2.4.0', icon: 'info',        color: 'text-indigo-400' },
              { label: 'Uptime del servidor',    value: '14d 06h 32m',           icon: 'schedule',    color: 'text-emerald-400' },
              { label: 'Base de datos',          value: 'MySQL 8.0 — 128 MB',    icon: 'database',    color: 'text-amber-400' },
              { label: 'Último backup',          value: '25/05/2026 03:00',      icon: 'backup',      color: 'text-slate-400' },
            ].map(c => (
              <div key={c.label} className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 flex items-center gap-4">
                <span className={`material-symbols-outlined ${c.color}`} style={{ fontSize: '28px' }}>{c.icon}</span>
                <div>
                  <p className="text-xs text-slate-500">{c.label}</p>
                  <p className="text-sm font-semibold text-slate-200 mt-0.5">{c.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Recursos */}
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-4">Recursos del servidor</h3>
            <div className="space-y-4">
              {[
                { label: 'CPU',       pct: 23, color: 'bg-indigo-500' },
                { label: 'Memoria',   pct: 61, color: 'bg-amber-500' },
                { label: 'Disco',     pct: 38, color: 'bg-emerald-500' },
                { label: 'Red (in/s)',pct: 12, color: 'bg-sky-500' },
              ].map(r => (
                <div key={r.label}>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>{r.label}</span>
                    <span className="font-mono">{r.pct}%</span>
                  </div>
                  <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className={`h-full ${r.color} rounded-full transition-all`} style={{ width: `${r.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Acciones de mantenimiento */}
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-4">Mantenimiento</h3>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Forzar backup',     icon: 'backup',           cls: 'border-slate-700 text-slate-400 hover:border-indigo-600 hover:text-indigo-300', msg: 'Backup iniciado correctamente' },
                { label: 'Limpiar caché',     icon: 'cleaning_services', cls: 'border-slate-700 text-slate-400 hover:border-amber-600  hover:text-amber-300',  msg: 'Caché limpiada correctamente' },
                { label: 'Exportar logs',     icon: 'download',          cls: 'border-slate-700 text-slate-400 hover:border-slate-500  hover:text-slate-200',  msg: 'Logs exportados' },
                { label: 'Reiniciar servicio',icon: 'restart_alt',       cls: 'border-rose-900  text-rose-400  hover:border-rose-500   hover:text-rose-300',   msg: 'Servicio reiniciando…' },
              ].map(btn => (
                <button
                  key={btn.label}
                  onClick={() => showToast(btn.msg)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-lg transition-colors ${btn.cls}`}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>{btn.icon}</span>
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Nuevo / Editar usuario ── */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/60 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-1.5 bg-indigo-600/20 rounded-lg">
                  <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '18px' }}>
                    {editingUser ? 'edit' : 'person_add'}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-100">{editingUser ? 'Editar Usuario' : 'Nuevo Usuario'}</h3>
              </div>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-500 hover:text-slate-100 transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
              </button>
            </div>

            <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">ID Operador <span className="text-rose-400">*</span></label>
                  <input
                    type="text"
                    value={form.operatorId}
                    onChange={e => setForm(p => ({ ...p, operatorId: e.target.value }))}
                    disabled={!!editingUser}
                    placeholder="OP-001"
                    className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm font-mono text-indigo-300 placeholder-slate-600 focus:outline-none focus:border-indigo-500 disabled:opacity-50 ${formErrors.operatorId ? 'border-rose-600' : 'border-slate-700'}`}
                  />
                  {formErrors.operatorId && <p className="text-xs text-rose-400 mt-1">{formErrors.operatorId}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Nombre completo <span className="text-rose-400">*</span></label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                    placeholder="Juan García"
                    className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500 ${formErrors.name ? 'border-rose-600' : 'border-slate-700'}`}
                  />
                  {formErrors.name && <p className="text-xs text-rose-400 mt-1">{formErrors.name}</p>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Email <span className="text-rose-400">*</span></label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                  placeholder="operador@empresa.com"
                  className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500 ${formErrors.email ? 'border-rose-600' : 'border-slate-700'}`}
                />
                {formErrors.email && <p className="text-xs text-rose-400 mt-1">{formErrors.email}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Rol</label>
                  <select
                    value={form.role}
                    onChange={e => setForm(p => ({ ...p, role: e.target.value as ApiUser['role'] }))}
                    className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="operator">Operador</option>
                    <option value="viewer">Visor</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Estado</label>
                  <select
                    value={form.estado}
                    onChange={e => setForm(p => ({ ...p, estado: e.target.value as ApiUser['estado'] }))}
                    className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="activo">Activo</option>
                    <option value="inactivo">Inactivo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Zona</label>
                <input
                  type="text"
                  value={form.zona}
                  onChange={e => setForm(p => ({ ...p, zona: e.target.value }))}
                  placeholder="Zona A"
                  className="w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Contraseña{' '}
                  {editingUser
                    ? <span className="text-slate-500 font-normal">(dejar vacío para no cambiar)</span>
                    : <span className="text-rose-400">*</span>
                  }
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                  placeholder={editingUser ? '••••••••' : 'Mínimo 6 caracteres'}
                  className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500 ${formErrors.password ? 'border-rose-600' : 'border-slate-700'}`}
                />
                {formErrors.password && <p className="text-xs text-rose-400 mt-1">{formErrors.password}</p>}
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
                onClick={handleSaveUser}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-lg transition-colors"
              >
                {saving && <span className="material-symbols-outlined animate-spin" style={{ fontSize: '14px' }}>sync</span>}
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>save</span>
                {editingUser ? 'Guardar cambios' : 'Crear usuario'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Confirmar borrado ── */}
      {pendingDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 w-full max-w-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-rose-950/60 rounded-lg">
                <span className="material-symbols-outlined text-rose-400" style={{ fontSize: '20px' }}>delete_forever</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-100">Eliminar usuario</h3>
                <p className="text-xs text-slate-400">Esta acción no se puede deshacer</p>
              </div>
            </div>
            <p className="text-sm text-slate-300 mb-4">
              ¿Eliminar a <span className="font-semibold text-slate-100">{pendingDelete.name}</span>?
              <span className="block text-xs text-slate-500 font-mono mt-0.5">{pendingDelete.operatorId}</span>
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-slate-100 border border-slate-700 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteUser}
                disabled={deleting}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-rose-700 hover:bg-rose-600 disabled:opacity-60 text-white rounded-lg transition-colors"
              >
                {deleting && <span className="material-symbols-outlined animate-spin" style={{ fontSize: '14px' }}>sync</span>}
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPage;
