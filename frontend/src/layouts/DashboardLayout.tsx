import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuthContext } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Estantes', icon: 'shelves', end: true },
  { to: '/dashboard/productos', label: 'Productos', icon: 'inventory_2', end: false },
  { to: '/dashboard/historial', label: 'Historial', icon: 'history', end: false },
  { to: '/dashboard/alertas', label: 'Alertas', icon: 'notifications', end: false },
  { to: '/dashboard/perfil', label: 'Mi Perfil', icon: 'person', end: false },
];

const ADMIN_NAV = { to: '/dashboard/admin', label: 'Admin', icon: 'admin_panel_settings', end: false };

const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuthContext();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = user?.role === 'admin' ? [...NAV_ITEMS, ADMIN_NAV] : NAV_ITEMS;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="dark min-h-screen bg-[#0b1326] text-slate-100 flex">
      <style>{`
        .material-symbols-outlined {
          font-family: 'Material Symbols Outlined';
          font-weight: normal; font-style: normal;
          display: inline-block; line-height: 1;
          text-transform: none; white-space: nowrap; direction: ltr;
        }
        .industrial-bg {
          background-color: #0b1326;
          background-image: radial-gradient(#1e293b 0.5px, transparent 0.5px);
          background-size: 24px 24px;
        }
        .nav-active { background: rgba(99,102,241,0.15); color: #a5b4fc; border-color: rgba(99,102,241,0.5); }
        .nav-inactive { color: #64748b; border-color: transparent; }
        .nav-inactive:hover { background: rgba(255,255,255,0.05); color: #94a3b8; }
      `}</style>

      {/* Sidebar - Desktop */}
      <aside className="hidden lg:flex flex-col w-56 bg-[#0a1428] border-r border-slate-800 fixed top-0 bottom-0 left-0 z-40">
        {/* Logo */}
        <div className="px-4 py-4 border-b border-slate-800 flex items-center gap-3">
          <div className="w-7 h-7 bg-indigo-500/20 rounded border border-indigo-500/40 flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '15px' }}>warehouse</span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-100 leading-none truncate">WMS Intelligent</p>
            <p className="text-[9px] text-slate-600 uppercase tracking-widest mt-0.5">Sistema de Almacén</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 py-3 space-y-0.5">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg border text-sm font-medium transition-all ${isActive ? 'nav-active' : 'nav-inactive'}`
              }
            >
              <span className="material-symbols-outlined" style={{ fontSize: '17px' }}>{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* User / Logout */}
        <div className="px-2 py-3 border-t border-slate-800">
          <div className="flex items-center gap-2 px-3 py-2 mb-1 rounded-lg bg-slate-800/40">
            <div className="w-6 h-6 rounded-full bg-indigo-500/30 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '13px' }}>person</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-200 truncate">{user?.name ?? 'Operador'}</p>
              <p className="text-[10px] text-slate-500 truncate">{user?.role ?? '—'}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 border border-transparent transition-all"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '17px' }}>logout</span>
            Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Mobile sidebar drawer */}
      <aside className={`lg:hidden fixed top-0 left-0 bottom-0 w-56 bg-[#0a1428] border-r border-slate-800 z-50 flex flex-col transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-indigo-500/20 rounded border border-indigo-500/40 flex items-center justify-center">
              <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '15px' }}>warehouse</span>
            </div>
            <p className="text-sm font-bold text-slate-100">WMS Intelligent</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="text-slate-500 hover:text-slate-300">
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>close</span>
          </button>
        </div>
        <nav className="flex-1 px-2 py-3 space-y-0.5">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg border text-sm font-medium transition-all ${isActive ? 'nav-active' : 'nav-inactive'}`
              }
            >
              <span className="material-symbols-outlined" style={{ fontSize: '17px' }}>{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="px-2 py-3 border-t border-slate-800">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 border border-transparent transition-all"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '17px' }}>logout</span>
            Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 lg:ml-56 flex flex-col min-h-screen">
        {/* Mobile top bar */}
        <header className="lg:hidden bg-[#0a1428] border-b border-slate-800 px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-slate-400 hover:text-slate-100"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>menu</span>
          </button>
          <p className="text-sm font-bold text-slate-100">WMS Intelligent</p>
          <button onClick={handleLogout} className="text-slate-400 hover:text-rose-400">
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>logout</span>
          </button>
        </header>

        {/* Page content */}
        <main className="flex-1 industrial-bg">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
