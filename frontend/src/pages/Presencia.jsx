import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Search,
  RefreshCw,
  Clock,
  MapPin,
  Car,
  AlertCircle,
  FilterX,
} from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  KpiCard,
  StatusBadge,
  EmptyState,
  SkeletonTable,
} from '../components/UI';

const CATEGORIAS = [
  { value: '', label: 'Todas las categorías' },
  { value: 'INVITADO', label: 'Invitado' },
  { value: 'PAQUETERIA', label: 'Paquetería' },
  { value: 'SERVICIO_TECNICO', label: 'Servicio Técnico' },
  { value: 'TRABAJADOR', label: 'Trabajador' },
];

const CATEGORIA_VARIANT = {
  INVITADO: 'indigo',
  PAQUETERIA: 'amber',
  SERVICIO_TECNICO: 'slate',
  TRABAJADOR: 'teal',
};

function formatHora(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function calcularTiempoDentro(horaEntrada, ahoraMs) {
  if (!horaEntrada) return '-';
  const diffMin = Math.max(0, Math.floor((ahoraMs - new Date(horaEntrada).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} min`;
  const horas = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return `${horas}h ${mins}m`;
}

export default function Presencia() {
  const [filtros, setFiltros] = useState({
    calle: '',
    numero: '',
    placas: '',
    tipo_visitante: '',
  });
  const [presencia, setPresencia] = useState([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');
  const [ahoraMs, setAhoraMs] = useState(() => Date.now());

  const fetchPresencia = useCallback(async (filtrosActuales, esRefresco = false) => {
    try {
      if (esRefresco) setRefrescando(true);
      const params = {};
      if (filtrosActuales.calle.trim()) params.calle = filtrosActuales.calle.trim();
      if (filtrosActuales.numero.trim()) params.numero = filtrosActuales.numero.trim();
      if (filtrosActuales.placas.trim()) params.placas = filtrosActuales.placas.trim();
      if (filtrosActuales.tipo_visitante) params.tipo_visitante = filtrosActuales.tipo_visitante;

      const { data } = await api.get('/accesos/presencia', { params });
      setPresencia(data.presencia || []);
      setTotal(data.total || 0);
      setAhoraMs(Date.now());
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Error al obtener la presencia actual.');
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPresencia(filtros, false);
    }, 0);

    const interval = setInterval(() => {
      fetchPresencia(filtros, true);
    }, 10000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [filtros, fetchPresencia]);

  const handleFiltroChange = (campo, valor) => {
    setFiltros((prev) => ({ ...prev, [campo]: valor }));
  };

  const limpiarFiltros = () => {
    setFiltros({ calle: '', numero: '', placas: '', tipo_visitante: '' });
  };

  const hayFiltros =
    filtros.calle || filtros.numero || filtros.placas || filtros.tipo_visitante;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Presencia en Privada"
        subtitle="Visitantes y proveedores actualmente dentro del residencial. Actualización automática cada 10 s."
        actions={
          <button
            type="button"
            onClick={() => fetchPresencia(filtros, true)}
            disabled={refrescando}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200/80 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition-all duration-150 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refrescando ? 'animate-spin text-[#14B8A6]' : ''}`} />
            <span>Actualizar</span>
          </button>
        }
      />

      {/* KPI Principal */}
      <KpiCard
        icon={Users}
        tint="teal"
        label="Personas y vehículos dentro ahora"
        value={cargando ? '-' : total}
        subtitle="Control de ocupación en tiempo real"
        badge={
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            En vivo
          </span>
        }
      />

      {/* Barra de filtros */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Filtrar por calle..."
              value={filtros.calle}
              onChange={(e) => handleFiltroChange('calle', e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            />
          </div>
          <input
            type="text"
            placeholder="Número exterior..."
            value={filtros.numero}
            onChange={(e) => handleFiltroChange('numero', e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
          />
          <input
            type="text"
            placeholder="Placas..."
            value={filtros.placas}
            onChange={(e) => handleFiltroChange('placas', e.target.value.toUpperCase())}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono uppercase text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
          />
          <select
            value={filtros.tipo_visitante}
            onChange={(e) => handleFiltroChange('tipo_visitante', e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
          >
            {CATEGORIAS.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={limpiarFiltros}
            disabled={!hayFiltros}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <FilterX className="w-3.5 h-3.5" />
            <span>Limpiar filtros</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {cargando ? (
        <SkeletonTable rows={5} cols={6} />
      ) : presencia.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No hay visitantes dentro en este momento"
          description={
            hayFiltros
              ? 'No se encontraron registros que coincidan con los filtros aplicados.'
              : 'Cuando un guardia registre una entrada válida aparecerá aquí.'
          }
        />
      ) : (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card overflow-hidden">
          {/* Tabla escritorio */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Visitante</th>
                  <th className="py-3.5 px-4">Categoría</th>
                  <th className="py-3.5 px-4">Vivienda</th>
                  <th className="py-3.5 px-4">Placas</th>
                  <th className="py-3.5 px-4">Hora entrada</th>
                  <th className="py-3.5 px-4">Tiempo dentro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {presencia.map((item) => {
                  const excedido =
                    item.fecha_expiracion &&
                    new Date(item.fecha_expiracion).getTime() < ahoraMs;
                  const placasMostrar =
                    item.placas_verificadas_entrada || item.placas_vehiculo || '-';

                  return (
                    <tr key={item.id_pase} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">{item.visitante_nombre}</p>
                        <p className="text-xs text-slate-500">Pase {item.tipo_pase}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge
                          variant={CATEGORIA_VARIANT[item.tipo_visitante] || 'slate'}
                          label={item.tipo_visitante?.replace('_', ' ')}
                        />
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-medium">
                        {item.calle} #{item.numero_exterior}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                        {placasMostrar}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 text-xs">
                        {formatHora(item.hora_entrada)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge
                          variant={excedido ? 'rose' : 'emerald'}
                          label={calcularTiempoDentro(item.hora_entrada, ahoraMs)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tarjetas en móvil */}
          <div className="md:hidden divide-y divide-slate-100">
            {presencia.map((item) => {
              const excedido =
                item.fecha_expiracion &&
                new Date(item.fecha_expiracion).getTime() < ahoraMs;
              const placasMostrar =
                item.placas_verificadas_entrada || item.placas_vehiculo || 'Sin placas';

              return (
                <div key={item.id_pase} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display font-bold text-slate-900 text-sm truncate">
                        {item.visitante_nombre}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {item.tipo_visitante?.replace('_', ' ')}
                      </p>
                    </div>
                    <StatusBadge
                      variant={excedido ? 'rose' : 'emerald'}
                      label={calcularTiempoDentro(item.hora_entrada, ahoraMs)}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate font-medium text-slate-700">
                        {item.calle} #{item.numero_exterior}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Car className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono truncate">{placasMostrar}</span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="truncate">Entrada: {formatHora(item.hora_entrada)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
