import { useState, useEffect, useCallback } from 'react';
import {
  ClipboardList,
  Search,
  FilterX,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  UserCheck,
  MapPin,
} from 'lucide-react';
import api from '../services/api';
import { PageHeader, StatusBadge, EmptyState, SkeletonTable } from '../components/UI';

const CATEGORIAS = [
  { value: '', label: 'Todas las categorías' },
  { value: 'INVITADO', label: 'Invitado' },
  { value: 'PAQUETERIA', label: 'Paquetería' },
  { value: 'SERVICIO_TECNICO', label: 'Servicio Técnico' },
  { value: 'TRABAJADOR', label: 'Trabajador' },
];

const MOVIMIENTO_VARIANT = {
  ENTRADA: 'emerald',
  SALIDA: 'indigo',
  DENEGADO: 'rose',
};

const PAGE_SIZE = 12;

function formatFecha(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function buildFilterParams(filtros) {
  const params = {};
  if (filtros.desde) {
    params.desde = new Date(`${filtros.desde}T00:00:00`).toISOString();
  }
  if (filtros.hasta) {
    params.hasta = new Date(`${filtros.hasta}T23:59:59.999`).toISOString();
  }
  if (filtros.tipo_visitante) params.tipo_visitante = filtros.tipo_visitante;
  if (filtros.calle.trim()) params.calle = filtros.calle.trim();
  if (filtros.id_guardia) params.id_guardia = filtros.id_guardia;
  return params;
}

export default function Bitacora() {
  const [filtros, setFiltros] = useState({
    desde: '',
    hasta: '',
    tipo_visitante: '',
    calle: '',
    id_guardia: '',
  });
  const [guardias, setGuardias] = useState([]);
  const [registros, setRegistros] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/usuarios', { params: { rol: 'GUARDIA' } })
      .then(({ data }) => setGuardias(data.usuarios || []))
      .catch(() => {});
  }, []);

  const fetchBitacora = useCallback(async (filtrosActuales) => {
    try {
      const params = buildFilterParams(filtrosActuales);
      const { data } = await api.get('/accesos/bitacora', { params });
      setRegistros(data.bitacora || []);
      setPagina(1);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Error al cargar la bitácora de accesos.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBitacora(filtros);
    }, 0);
    return () => clearTimeout(timer);
  }, [filtros, fetchBitacora]);

  const handleFiltroChange = (campo, valor) => {
    setCargando(true);
    setFiltros((prev) => ({ ...prev, [campo]: valor }));
  };

  const limpiarFiltros = () => {
    setCargando(true);
    setFiltros({
      desde: '',
      hasta: '',
      tipo_visitante: '',
      calle: '',
      id_guardia: '',
    });
  };

  const hayFiltros =
    filtros.desde ||
    filtros.hasta ||
    filtros.tipo_visitante ||
    filtros.calle ||
    filtros.id_guardia;

  const totalPaginas = Math.max(1, Math.ceil(registros.length / PAGE_SIZE));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const inicio = (paginaSegura - 1) * PAGE_SIZE;
  const registrosPaginados = registros.slice(inicio, inicio + PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bitácora de Accesos"
        subtitle="Historial auditable de entradas, salidas e intentos denegados en caseta."
      />

      {/* Filtros */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Desde
            </label>
            <input
              type="date"
              value={filtros.desde}
              onChange={(e) => handleFiltroChange('desde', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Hasta
            </label>
            <input
              type="date"
              value={filtros.hasta}
              onChange={(e) => handleFiltroChange('hasta', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Categoría
            </label>
            <select
              value={filtros.tipo_visitante}
              onChange={(e) => handleFiltroChange('tipo_visitante', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            >
              {CATEGORIAS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Calle
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar calle..."
                value={filtros.calle}
                onChange={(e) => handleFiltroChange('calle', e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Guardia
            </label>
            <select
              value={filtros.id_guardia}
              onChange={(e) => handleFiltroChange('id_guardia', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            >
              <option value="">Todos los guardias</option>
              {guardias.map((g) => (
                <option key={g.id_usuario} value={g.id_usuario}>
                  {g.nombre_completo}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={limpiarFiltros}
              disabled={!hayFiltros}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <FilterX className="w-3.5 h-3.5" />
              <span>Limpiar</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {cargando ? (
        <SkeletonTable rows={6} cols={6} />
      ) : registros.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Sin registros en la bitácora"
          description="No se encontraron movimientos para los criterios seleccionados."
        />
      ) : (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card overflow-hidden">
          {/* Tabla escritorio */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Fecha y hora</th>
                  <th className="py-3.5 px-4">Movimiento</th>
                  <th className="py-3.5 px-4">Visitante / Categoría</th>
                  <th className="py-3.5 px-4">Vivienda</th>
                  <th className="py-3.5 px-4">Placas</th>
                  <th className="py-3.5 px-4">Guardia</th>
                  <th className="py-3.5 px-4">Observaciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {registrosPaginados.map((row) => (
                  <tr key={row.id_bitacora} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatFecha(row.fecha_hora_escaneo)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge
                        variant={MOVIMIENTO_VARIANT[row.tipo_movimiento] || 'slate'}
                        label={row.tipo_movimiento}
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">
                        {row.visitante_nombre || 'No identificado'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.tipo_visitante ? row.tipo_visitante.replace('_', ' ') : '-'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-slate-700">
                      {row.calle ? `${row.calle} #${row.numero_exterior}` : '-'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                      {row.placas_verificadas || row.placas_vehiculo || '-'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      {row.guardia_nombre || '-'}
                    </td>
                    <td
                      className="py-3.5 px-4 text-xs text-slate-500 max-w-xs truncate"
                      title={row.observaciones || ''}
                    >
                      {row.observaciones || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tarjetas móvil */}
          <div className="md:hidden divide-y divide-slate-100">
            {registrosPaginados.map((row) => (
              <div key={row.id_bitacora} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-slate-900 truncate">
                      {row.visitante_nombre || 'Token no asociado'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatFecha(row.fecha_hora_escaneo)}
                    </p>
                  </div>
                  <StatusBadge
                    variant={MOVIMIENTO_VARIANT[row.tipo_movimiento] || 'slate'}
                    label={row.tipo_movimiento}
                  />
                </div>
                <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 space-y-1 border border-slate-100">
                  {row.calle && (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate font-medium text-slate-700">
                        {row.calle} #{row.numero_exterior}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 min-w-0">
                    <UserCheck className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span className="truncate">Guardia: {row.guardia_nombre || '-'}</span>
                  </div>
                  {row.observaciones && (
                    <p className="text-slate-500 pt-0.5 break-words">{row.observaciones}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Paginación */}
          <div className="px-4 py-3.5 bg-slate-50/80 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-slate-500 text-center sm:text-left">
              Mostrando <span className="font-semibold text-slate-700">{inicio + 1}</span> a{' '}
              <span className="font-semibold text-slate-700">
                {Math.min(inicio + PAGE_SIZE, registros.length)}
              </span>{' '}
              de <span className="font-semibold text-slate-700">{registros.length}</span> registros
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={paginaSegura <= 1}
                onClick={() => setPagina((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>
              <span className="text-xs font-medium text-slate-600 px-1.5 whitespace-nowrap">
                {paginaSegura} / {totalPaginas}
              </span>
              <button
                type="button"
                disabled={paginaSegura >= totalPaginas}
                onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <span>Siguiente</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
