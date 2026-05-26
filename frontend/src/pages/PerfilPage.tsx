import React from 'react';
import { useAuthContext } from '../context/AuthContext';

const PerfilPage: React.FC = () => {
  const { user } = useAuthContext();

  const roleLabel: Record<string, string> = {
    admin: 'Administrador',
    supervisor: 'Supervisor',
    operador: 'Operador',
  };

  return (
    <div className="p-4 sm:p-6 max-w-xl">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-100">Perfil del Operador</h2>
        <p className="text-xs text-slate-500 mt-0.5">Información de la sesión activa</p>
      </div>

      {/* Avatar card */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6 flex items-center gap-5 mb-4">
        <div className="w-16 h-16 rounded-full bg-indigo-500/20 border-2 border-indigo-500/40 flex items-center justify-center flex-shrink-0">
          <span className="material-symbols-outlined text-indigo-400" style={{ fontSize: '32px' }}>person</span>
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-100">{user?.name ?? '—'}</h3>
          <p className="text-sm text-slate-400 font-mono">{user?.operatorId ?? '—'}</p>
          <span className="mt-1 inline-block text-[10px] font-bold px-2 py-0.5 bg-indigo-500/20 text-indigo-400 border border-indigo-500/40 rounded uppercase tracking-wider">
            {user?.role ? (roleLabel[user.role] ?? user.role) : '—'}
          </span>
        </div>
      </div>

      {/* Details */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden mb-4">
        {[
          { label: 'ID de Operador', value: user?.operatorId, icon: 'badge' },
          { label: 'Nombre completo', value: user?.name, icon: 'person' },
          { label: 'Rol', value: user?.role ? (roleLabel[user.role] ?? user.role) : '—', icon: 'admin_panel_settings' },
          { label: 'Permisos', value: user?.permissions?.join(', ') ?? '—', icon: 'key' },
        ].map(({ label, value, icon }, i) => (
          <div key={i} className={`flex items-center gap-4 px-5 py-3.5 ${i > 0 ? 'border-t border-slate-700/40' : ''}`}>
            <span className="material-symbols-outlined text-slate-500 flex-shrink-0" style={{ fontSize: '16px' }}>{icon}</span>
            <div className="flex-1 flex items-center justify-between">
              <span className="text-xs text-slate-500 uppercase tracking-wider">{label}</span>
              <span className="text-sm text-slate-200 font-mono">{value ?? '—'}</span>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};

export default PerfilPage;
