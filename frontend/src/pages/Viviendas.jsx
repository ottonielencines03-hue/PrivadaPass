import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Home,
  PlusCircle,
  Pencil,
  Power,
  Search,
  AlertCircle,
  CheckCircle2,
  Loader2,
  X,
  User,
} from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  StatusBadge,
  EmptyState,
  SkeletonTable,
  PRIMARY_BTN_CLASSES,
} from '../components/UI';

export default function Viviendas() {
  const [viviendas, setViviendas] = useState([]);
  const [residentes, setResidentes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [error, setError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  // Formulario creación
  const [idResidente, setIdResidente] = useState('');
  const [calle, setCalle] = useState('');
  const [numeroExterior, setNumeroExterior] = useState('');
  const [creando, setCreando] = useState(false);

  // Estado por fila
  const [togglingId, setTogglingId] = useState(null);

  // Modal edición
  const [viviendaEditando, setViviendaEditando] = useState(null);
  const [editResidente, setEditResidente] = useState('');
  const [editCalle, setEditCalle] = useState('');
  const [editNumero, setEditNumero] = useState('');
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  const fetchDatos = useCallback(async () => {
    try {
      const [vivRes, resUsers] = await Promise.all([
        api.get('/viviendas'),
        api.get('/usuarios', { params: { rol: 'RESIDENTE' } }),
      ]);
      const listaViv = vivRes.data.viviendas || [];
      const listaRes = resUsers.data.usuarios || [];

      setViviendas(listaViv);
      setResidentes(listaRes);
      setIdResidente((prev) => prev || (listaRes[0] ? String(listaRes[0].id_usuario) : ''));
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Error al cargar viviendas y residentes.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDatos();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchDatos]);

  const handleCrear = async (e) => {
    e.preventDefault();
    setError('');
    setMensajeExito('');

    if (!idResidente || !calle.trim() || !numeroExterior.trim()) {
      setError('Residente titular, calle y número exterior son obligatorios.');
      return;
    }

    try {
      setCreando(true);
      await api.post('/viviendas', {
        id_residente_titular: Number(idResidente),
        calle: calle.trim(),
        numero_exterior: numeroExterior.trim(),
      });
      setCalle('');
      setNumeroExterior('');
      setMensajeExito('Vivienda asignada correctamente al residente.');
      await fetchDatos();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo asignar la vivienda.');
    } finally {
      setCreando(false);
    }
  };

  const abrirModalEdicion = (v) => {
    setError('');
    setMensajeExito('');
    setViviendaEditando(v);
    setEditResidente(String(v.id_residente_titular));
    setEditCalle(v.calle);
    setEditNumero(v.numero_exterior);
  };

  const handleGuardarEdicion = async (e) => {
    e.preventDefault();
    if (!viviendaEditando) return;

    try {
      setGuardandoEdicion(true);
      await api.put(`/viviendas/${viviendaEditando.id_vivienda}`, {
        id_residente_titular: Number(editResidente),
        calle: editCalle.trim(),
        numero_exterior: editNumero.trim(),
      });
      setViviendaEditando(null);
      setMensajeExito('Vivienda actualizada correctamente.');
      await fetchDatos();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo actualizar la vivienda.');
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const handleToggleEstatus = async (v) => {
    setError('');
    setMensajeExito('');
    const nuevoEstatus = v.estatus === 'ACTIVO' ? 'SUSPENDIDO' : 'ACTIVO';

    try {
      setTogglingId(v.id_vivienda);
      await api.patch(`/viviendas/${v.id_vivienda}/estatus`, {
        estatus: nuevoEstatus,
      });
      setMensajeExito(
        `Vivienda ${v.calle} #${v.numero_exterior} marcada como ${nuevoEstatus}.`
      );
      await fetchDatos();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo cambiar el estatus de la vivienda.');
    } finally {
      setTogglingId(null);
    }
  };

  const viviendasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return viviendas;
    return viviendas.filter(
      (v) =>
        (v.calle || '').toLowerCase().includes(q) ||
        (v.numero_exterior || '').toLowerCase().includes(q) ||
        (v.nombre_residente || '').toLowerCase().includes(q) ||
        (v.correo_residente || '').toLowerCase().includes(q)
    );
  }, [viviendas, busqueda]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestión de Viviendas"
        subtitle="Asigna domicilios a residentes titulares, reasigna titulares o suspende el acceso a una vivienda."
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

      {/* Formulario asignar vivienda */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-full bg-teal-50 text-teal-700 ring-1 ring-teal-200/70 flex items-center justify-center shrink-0">
            <PlusCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Asignar nueva vivienda
            </h2>
            <p className="text-xs text-slate-500">
              Vincula una calle y número exterior a un usuario con rol Residente
            </p>
          </div>
        </div>

        {!cargando && residentes.length === 0 ? (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              No hay usuarios con rol Residente registrados todavía. Crea uno primero para asignarle una vivienda.
            </span>
            <Link
              to="/usuarios"
              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 text-center transition-colors"
            >
              Ir a Usuarios
            </Link>
          </div>
        ) : (
          <form onSubmit={handleCrear} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Residente titular *
              </label>
              <select
                value={idResidente}
                onChange={(e) => setIdResidente(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
              >
                {residentes.map((r) => (
                  <option key={r.id_usuario} value={r.id_usuario}>
                    {r.nombre_completo} ({r.correo}){!r.activo ? ' [Inactivo]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Calle *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Av. Los Pinos"
                value={calle}
                onChange={(e) => setCalle(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Número exterior *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. 108"
                value={numeroExterior}
                onChange={(e) => setNumeroExterior(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={creando || cargando}
                className={`${PRIMARY_BTN_CLASSES} w-full rounded-xl`}
              >
                {creando ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <Home className="w-4 h-4" />
                    <span>Asignar</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Buscador */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Buscar por calle, número o residente..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
          />
        </div>
      </div>

      {/* Tabla / Tarjetas */}
      {cargando ? (
        <SkeletonTable rows={5} cols={4} />
      ) : viviendasFiltradas.length === 0 ? (
        <EmptyState
          icon={Home}
          title="No hay viviendas registradas"
          description={
            busqueda
              ? 'No se encontraron viviendas que coincidan con tu búsqueda.'
              : 'Asigna la primera vivienda a un residente utilizando el formulario superior.'
          }
        />
      ) : (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card overflow-hidden">
          {/* Escritorio */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Dirección</th>
                  <th className="py-3.5 px-4">Residente titular</th>
                  <th className="py-3.5 px-4">Estatus acceso</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {viviendasFiltradas.map((v) => {
                  const activa = v.estatus === 'ACTIVO';
                  const procesando = togglingId === v.id_vivienda;

                  return (
                    <tr key={v.id_vivienda} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {v.calle} #{v.numero_exterior}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900">{v.nombre_residente || '-'}</p>
                        <p className="text-xs text-slate-500">{v.correo_residente || ''}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge
                          variant={activa ? 'emerald' : 'rose'}
                          label={v.estatus}
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => abrirModalEdicion(v)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            disabled={procesando}
                            onClick={() => handleToggleEstatus(v)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 ${
                              activa
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {procesando ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Power className="w-3.5 h-3.5" />
                            )}
                            <span>{activa ? 'Suspender' : 'Activar'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Móvil */}
          <div className="md:hidden divide-y divide-slate-100">
            {viviendasFiltradas.map((v) => {
              const activa = v.estatus === 'ACTIVO';
              const procesando = togglingId === v.id_vivienda;

              return (
                <div key={v.id_vivienda} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display font-bold text-slate-900 text-sm truncate">
                        {v.calle} #{v.numero_exterior}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1 min-w-0">
                        <User className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span className="truncate">{v.nombre_residente || '-'}</span>
                      </div>
                    </div>
                    <StatusBadge
                      variant={activa ? 'emerald' : 'rose'}
                      label={v.estatus}
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => abrirModalEdicion(v)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      disabled={procesando}
                      onClick={() => handleToggleEstatus(v)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-40 ${
                        activa
                          ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {procesando ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Power className="w-3.5 h-3.5" />
                      )}
                      <span>{activa ? 'Suspender' : 'Activar'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal editar vivienda */}
      {viviendaEditando && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1220]/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !guardandoEdicion && setViviendaEditando(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200/80 shadow-2xl max-w-md w-full p-6 space-y-4 relative animate-page-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => !guardandoEdicion && setViviendaEditando(null)}
              className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">Editar vivienda</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Actualiza la dirección o reasigna el residente titular.
              </p>
            </div>

            <form onSubmit={handleGuardarEdicion} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Residente titular
                </label>
                <select
                  value={editResidente}
                  onChange={(e) => setEditResidente(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
                >
                  {residentes.map((r) => (
                    <option key={r.id_usuario} value={r.id_usuario}>
                      {r.nombre_completo} ({r.correo})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Calle
                  </label>
                  <input
                    type="text"
                    required
                    value={editCalle}
                    onChange={(e) => setEditCalle(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Número exterior
                  </label>
                  <input
                    type="text"
                    required
                    value={editNumero}
                    onChange={(e) => setEditNumero(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={guardandoEdicion}
                  onClick={() => setViviendaEditando(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoEdicion}
                  className={`${PRIMARY_BTN_CLASSES} flex-1 rounded-xl`}
                >
                  {guardandoEdicion && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{guardandoEdicion ? 'Guardando...' : 'Guardar cambios'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
