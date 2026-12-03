import { useState, useEffect, useCallback } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Ticket,
  PlusCircle,
  ScanLine,
  Users,
  AlertTriangle,
  ClipboardList,
  BarChart3,
  UserCog,
  Home,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { StatusBadge } from './UI';
import Logo from './Logo';

const ROL_LABELS = {
  ADMIN: 'Administrador',
  GUARDIA: 'Guardia de Caseta',
  RESIDENTE: 'Residente',
};

const ROL_BADGE_VARIANT = {
  ADMIN: 'indigo',
  GUARDIA: 'teal',
  RESIDENTE: 'emerald',
};

function getInitials(nombre) {
  if (!nombre) return 'PP';
  const parts = nombre.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function Layout() {
  const { usuario, logout } = useAuth();
  const location = useLocation();
  const [alertasCount, setAlertasCount] = useState(0);

  const puedeVerAlertas = usuario?.rol === 'ADMIN' || usuario?.rol === 'GUARDIA';

  const fetchAlertasCount = useCallback(async () => {
    if (!puedeVerAlertas) return;
    try {
      const { data } = await api.get('/alertas');
      const total =
        (data.exceso_permanencia?.total || 0) +
        (data.intentos_denegados?.total || 0);
      setAlertasCount(total);
    } catch {
      // Silencioso en el polling del indicador
    }
  }, [puedeVerAlertas]);

  useEffect(() => {
    if (!puedeVerAlertas) return;
    const initTimer = setTimeout(fetchAlertasCount, 0);
    const interval = setInterval(fetchAlertasCount, 15000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [puedeVerAlertas, fetchAlertasCount]);

  const getNavLinks = () => {
    switch (usuario?.rol) {
      case 'RESIDENTE':
        return [
          { to: '/mis-pases', label: 'Mis pases', icon: Ticket },
          { to: '/nuevo-pase', label: 'Nuevo pase', icon: PlusCircle },
        ];
      case 'GUARDIA':
        return [
          { to: '/escaner', label: 'Escáner', icon: ScanLine },
          { to: '/presencia', label: 'Presencia', icon: Users },
          { to: '/alertas', label: 'Alertas', icon: AlertTriangle, badge: alertasCount },
        ];
      case 'ADMIN':
        return [
          { to: '/presencia', label: 'Presencia', icon: Users },
          { to: '/alertas', label: 'Alertas', icon: AlertTriangle, badge: alertasCount },
          { to: '/bitacora', label: 'Bitácora', icon: ClipboardList },
          { to: '/analitica', label: 'Analítica', icon: BarChart3 },
          { to: '/usuarios', label: 'Usuarios', icon: UserCog },
          { to: '/viviendas', label: 'Viviendas', icon: Home },
        ];
      default:
        return [];
    }
  };

  const navLinks = getNavLinks();
  const iniciales = getInitials(usuario?.nombre_completo);
  const handleLogout = () => {
    logout();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex overflow-x-hidden">
      {/* Sidebar oscura navy en escritorio */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#0B1220] text-slate-100 border-r border-white/10 z-30">
        {/* Glow sutil superior */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-teal-500/10 to-transparent" />

        {/* Marca */}
        <div className="relative h-16 px-5 flex items-center border-b border-white/10 shrink-0">
          <Logo variant="completo" size={36} tema="oscuro" />
        </div>

        {/* Navegación */}
        <nav className="relative flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Panel de control
          </p>
          {navLinks.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `relative group flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-teal-500/15 text-teal-200 font-semibold border border-teal-400/20 shadow-sm'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-[#14B8A6]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-5 h-5 shrink-0 transition-colors duration-150 ${
                          isActive
                            ? 'text-[#14B8A6]'
                            : 'text-slate-500 group-hover:text-slate-200'
                        }`}
                      />
                      <span className="truncate">{link.label}</span>
                    </div>
                    {typeof link.badge === 'number' && link.badge > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold bg-rose-500 text-white shadow-sm">
                        {link.badge > 99 ? '99+' : link.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Tarjeta inferior de perfil en sidebar */}
        <div className="relative p-3.5 border-t border-white/10">
          <div className="rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-3 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-teal-500 to-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0 ring-1 ring-white/20">
                {iniciales}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {usuario?.nombre_completo}
                </p>
                <p className="text-[11px] text-teal-300/90 truncate">
                  {ROL_LABELS[usuario?.rol] || usuario?.rol}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="p-2 rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors duration-150 cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Contenedor principal derecho */}
      <div className="flex-1 flex flex-col md:pl-64 min-w-0">
        {/* Cabecera superior con avatar de iniciales y chip de rol */}
        <header className="h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-20 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Logo compacto en móvil */}
          <div className="flex items-center md:hidden min-w-0">
            <Logo variant="completo" size={32} tema="claro" />
          </div>

          {/* Contexto en escritorio */}
          <div className="hidden md:flex items-center gap-2.5">
            <span className="inline-block w-2 h-2 rounded-full bg-teal-500" />
            <span className="text-xs font-medium text-slate-500">
              Residencial protegido &bull; Sesión verificada
            </span>
          </div>

          {/* Avatar iniciales, nombre, chip de rol y cerrar sesión */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-[#0B1220] via-slate-800 to-indigo-900 text-teal-300 text-xs font-bold flex items-center justify-center ring-2 ring-teal-500/25 shrink-0">
                {iniciales}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-slate-900 leading-tight max-w-[160px] truncate">
                  {usuario?.nombre_completo || 'Usuario'}
                </p>
                <div className="mt-0.5">
                  <StatusBadge
                    variant={ROL_BADGE_VARIANT[usuario?.rol] || 'slate'}
                    label={ROL_LABELS[usuario?.rol] || usuario?.rol}
                  />
                </div>
              </div>
            </div>

            <div className="sm:hidden">
              <StatusBadge
                variant={ROL_BADGE_VARIANT[usuario?.rol] || 'slate'}
                label={usuario?.rol}
              />
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100/80 border border-slate-200/80 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-all duration-150 cursor-pointer"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cerrar sesión</span>
            </button>
          </div>
        </header>

        {/* Contenido principal con transición fade-in */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-7 pb-28 md:pb-10">
          <div key={location.pathname} className="animate-page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Barra inferior flotante en móvil */}
      <nav
        aria-label="Navegación principal móvil"
        className="md:hidden fixed bottom-3 inset-x-3 rounded-2xl bg-[#0B1220]/95 backdrop-blur-md border border-white/10 shadow-xl z-30 flex items-center justify-around px-1 py-1.5"
      >
        {navLinks.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center py-1.5 px-1 rounded-xl min-w-0 flex-1 transition-all duration-150 ${
                  isActive
                    ? 'bg-teal-500/15 text-[#14B8A6]'
                    : 'text-slate-400 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="relative">
                    <Icon
                      className={`w-4 h-4 sm:w-5 sm:h-5 ${
                        isActive ? 'text-[#14B8A6]' : 'text-slate-400'
                      }`}
                    />
                    {typeof link.badge === 'number' && link.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2 inline-flex items-center justify-center min-w-[15px] h-3.5 px-1 rounded-full text-[9px] font-bold bg-rose-500 text-white">
                        {link.badge > 9 ? '9+' : link.badge}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] mt-1 truncate max-w-full px-0.5 ${
                      isActive ? 'font-semibold text-teal-200' : 'font-medium'
                    }`}
                  >
                    {link.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
