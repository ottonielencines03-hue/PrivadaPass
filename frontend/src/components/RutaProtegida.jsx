import { Navigate } from 'react-router-dom';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * Componente para proteger rutas según estado de autenticación y rol.
 */
export default function RutaProtegida({ roles = [], children }) {
  const { usuario, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0B1220] text-slate-200">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-[#14B8A6] animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-300">Verificando credenciales...</p>
        </div>
      </div>
    );
  }

  if (!usuario) {
    return <Navigate to="/login" replace />;
  }

  if (roles.length > 0 && !roles.includes(usuario.rol)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center animate-page-enter">
        <div className="w-16 h-16 bg-rose-50 text-rose-600 border border-rose-200/80 rounded-2xl flex items-center justify-center mb-4 shadow-card">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="font-display text-xl font-bold text-slate-900 mb-1.5">
          Acceso restringido
        </h2>
        <p className="text-sm text-slate-500 max-w-md leading-relaxed">
          Tu cuenta con rol <span className="font-semibold text-slate-800">{usuario.rol}</span> no cuenta con autorización para acceder a este módulo.
        </p>
      </div>
    );
  }

  return children;
}
