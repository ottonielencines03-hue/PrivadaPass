import { useState, useEffect, useCallback } from 'react';
import {
  UserPlus,
  UserCog,
  Mail,
  Phone,
  Shield,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Power,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  PageHeader,
  StatusBadge,
  EmptyState,
  SkeletonTable,
  PRIMARY_BTN_CLASSES,
} from '../components/UI';

const ROLES = [
  { value: 'RESIDENTE', label: 'Residente' },
  { value: 'GUARDIA', label: 'Guardia' },
  { value: 'ADMIN', label: 'Administrador' },
];

const ROL_VARIANT = {
  ADMIN: 'indigo',
  GUARDIA: 'teal',
  RESIDENTE: 'slate',
};

export default function Usuarios() {
  const { usuario: usuarioActual } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  // Formulario nuevo usuario
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState('RESIDENTE');
  const [creando, setCreando] = useState(false);

  const [togglingId, setTogglingId] = useState(null);

  const fetchUsuarios = useCallback(async () => {
    try {
      const { data } = await api.get('/usuarios');
      setUsuarios(data.usuarios || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Error al cargar la lista de usuarios.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsuarios();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchUsuarios]);

  const handleCrear = async (e) => {
    e.preventDefault();
    setError('');
    setMensajeExito('');

    if (!nombre.trim() || !correo.trim() || !password) {
      setError('Nombre completo, correo y contraseña son obligatorios.');
      return;
    }

    try {
      setCreando(true);
      await api.post('/auth/register', {
        nombre_completo: nombre.trim(),
        correo: correo.trim(),
        password,
        telefono: telefono.trim() || undefined,
        rol,
      });

      setNombre('');
      setCorreo('');
      setTelefono('');
      setPassword('');
      setRol('RESIDENTE');
      setMensajeExito('Usuario registrado correctamente.');
      await fetchUsuarios();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo registrar el usuario.');
    } finally {
      setCreando(false);
    }
  };

  const handleToggleActivo = async (user) => {
    setError('');
    setMensajeExito('');
    try {
      setTogglingId(user.id_usuario);
      await api.patch(`/usuarios/${user.id_usuario}/activo`, {
        activo: !user.activo,
      });
      await fetchUsuarios();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo actualizar el estatus del usuario.');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administración de Usuarios"
        subtitle="Alta de residentes, guardias y administradores, y control de cuentas activas."
      />

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {mensajeExito && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <span>{mensajeExito}</span>
        </div>
      )}

      {/* Formulario de creación */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-full bg-teal-50 text-teal-700 ring-1 ring-teal-200/70 flex items-center justify-center shrink-0">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Registrar nuevo usuario
            </h2>
            <p className="text-xs text-slate-500">
              Crea una cuenta con acceso inmediato según su rol
            </p>
          </div>
        </div>

        <form onSubmit={handleCrear} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Nombre completo *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Laura Gómez"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Correo electrónico *
            </label>
            <input
              type="email"
              required
              placeholder="correo@privada.com"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Teléfono
            </label>
            <input
              type="text"
              placeholder="6691234567"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Rol *
            </label>
            <select
              value={rol}
              onChange={(e) => setRol(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            >
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Contraseña *
            </label>
            <input
              type="password"
              required
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            />
          </div>

          <div className="lg:col-span-4 flex items-end justify-end">
            <button
              type="submit"
              disabled={creando}
              className={`${PRIMARY_BTN_CLASSES} w-full sm:w-auto px-5 rounded-xl`}
            >
              {creando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Registrando...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Crear usuario</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Listado */}
      {cargando ? (
        <SkeletonTable rows={5} cols={5} />
      ) : usuarios.length === 0 ? (
        <EmptyState
          icon={UserCog}
          title="No hay usuarios registrados"
          description="Registra el primer residente, guardia o administrador utilizando el formulario superior."
        />
      ) : (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card overflow-hidden">
          {/* Tabla escritorio */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Nombre</th>
                  <th className="py-3.5 px-4">Correo</th>
                  <th className="py-3.5 px-4">Teléfono</th>
                  <th className="py-3.5 px-4">Rol</th>
                  <th className="py-3.5 px-4">Estatus</th>
                  <th className="py-3.5 px-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {usuarios.map((u) => {
                  const esMismoUsuario = Number(u.id_usuario) === Number(usuarioActual?.id_usuario);
                  const procesando = togglingId === u.id_usuario;

                  return (
                    <tr key={u.id_usuario} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {u.nombre_completo}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{u.correo}</td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 font-mono">
                        {u.telefono || '-'}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge variant={ROL_VARIANT[u.rol] || 'slate'} label={u.rol} />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge
                          variant={u.activo ? 'emerald' : 'rose'}
                          label={u.activo ? 'Activo' : 'Inactivo'}
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={procesando || (esMismoUsuario && u.activo)}
                          onClick={() => handleToggleActivo(u)}
                          title={
                            esMismoUsuario && u.activo
                              ? 'No puedes desactivar tu propia cuenta'
                              : undefined
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            u.activo
                              ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {procesando ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Power className="w-3.5 h-3.5" />
                          )}
                          <span>{u.activo ? 'Desactivar' : 'Activar'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tarjetas móvil */}
          <div className="md:hidden divide-y divide-slate-100">
            {usuarios.map((u) => {
              const esMismoUsuario = Number(u.id_usuario) === Number(usuarioActual?.id_usuario);
              const procesando = togglingId === u.id_usuario;

              return (
                <div key={u.id_usuario} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display font-bold text-slate-900 text-sm truncate">
                        {u.nombre_completo}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <StatusBadge variant={ROL_VARIANT[u.rol] || 'slate'} label={u.rol} />
                        <StatusBadge
                          variant={u.activo ? 'emerald' : 'rose'}
                          label={u.activo ? 'Activo' : 'Inactivo'}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 space-y-1 border border-slate-100">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Mail className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate">{u.correo}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{u.telefono || 'Sin teléfono'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span>ID #{u.id_usuario}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={procesando || (esMismoUsuario && u.activo)}
                    onClick={() => handleToggleActivo(u)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 ${
                      u.activo
                        ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {procesando ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Power className="w-3.5 h-3.5" />
                    )}
                    <span>{u.activo ? 'Desactivar usuario' : 'Activar usuario'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
