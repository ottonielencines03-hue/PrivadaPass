import { useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle,
  ShieldX,
  Clock,
  MapPin,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  KpiCard,
  StatusBadge,
  EmptyState,
  SkeletonCards,
} from '../components/UI';

function formatFecha(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export default function Alertas() {
  const [exceso, setExceso] = useState([]);
  const [denegados, setDenegados] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');

  const fetchAlertas = useCallback(async (esRefresco = false) => {
    try {
      if (esRefresco) setRefrescando(true);
      const { data } = await api.get('/alertas');
      setExceso(data.exceso_permanencia?.items || []);
      setDenegados(data.intentos_denegados?.items || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudieron obtener las alertas.');
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      fetchAlertas(false);
    }, 0);

    const interval = setInterval(() => {
      fetchAlertas(true);
    }, 15000);

    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [fetchAlertas]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Alertas de Seguridad"
        subtitle="Monitoreo de excesos de permanencia e intentos de acceso denegados en las últimas 24 horas. Refresco cada 15 s."
        actions={
          <button
            type="button"
            onClick={() => fetchAlertas(true)}
            disabled={refrescando}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200/80 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition-all duration-150 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refrescando ? 'animate-spin text-[#14B8A6]' : ''}`} />
            <span>Actualizar</span>
          </button>
        }
      />

      {/* Resumen KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <KpiCard
          icon={AlertTriangle}
          tint="rose"
          label="Excesos de permanencia"
          value={cargando ? '-' : exceso.length}
          subtitle="Visitantes dentro con vigencia vencida"
        />
        <KpiCard
          icon={ShieldX}
          tint="amber"
          label="Intentos denegados (24 h)"
          value={cargando ? '-' : denegados.length}
          subtitle="Rechazos registrados en caseta"
        />
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Sección 1: Exceso de permanencia */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-rose-50 text-rose-600 ring-1 ring-rose-200/80 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Exceso de permanencia
              </h2>
              <p className="text-xs text-slate-500">
                Pases activos dentro de la privada cuya vigencia ya expiró
              </p>
            </div>
          </div>
          <StatusBadge
            variant={exceso.length > 0 ? 'rose' : 'emerald'}
            label={`${exceso.length} activos`}
          />
        </div>

        {cargando ? (
          <SkeletonCards count={3} />
        ) : exceso.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Sin excesos de permanencia"
            description="Todos los visitantes actualmente dentro de la privada se encuentran dentro de su horario autorizado."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {exceso.map((item) => (
              <div
                key={item.id_pase}
                className="bg-white rounded-2xl border border-rose-200/90 shadow-card p-5 space-y-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold text-slate-900 truncate">
                      {item.visitante}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.tipo_visitante?.replace('_', ' ')}
                    </p>
                  </div>
                  <StatusBadge variant="rose" label={`+${item.minutos_exceso} min`} />
                </div>

                <div className="bg-rose-50/70 border border-rose-100 rounded-xl p-3 text-xs text-slate-700 space-y-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span className="font-semibold truncate">{item.vivienda}</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span className="truncate">Expiró: {formatFecha(item.fecha_expiracion)}</span>
                  </div>
                  {item.placas_vehiculo && (
                    <div className="text-slate-600">
                      Placas: <span className="font-mono font-semibold">{item.placas_vehiculo}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sección 2: Intentos denegados últimas 24 h */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-amber-50 text-amber-600 ring-1 ring-amber-200/80 flex items-center justify-center shrink-0">
              <ShieldX className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Intentos denegados (últimas 24 horas)
              </h2>
              <p className="text-xs text-slate-500">
                Registros rechazados en caseta por expiración, veto, suspensión o token inválido
              </p>
            </div>
          </div>
          <StatusBadge
            variant={denegados.length > 0 ? 'amber' : 'slate'}
            label={`${denegados.length} intentos`}
          />
        </div>

        {cargando ? (
          <SkeletonCards count={3} />
        ) : denegados.length === 0 ? (
          <EmptyState
            icon={ShieldX}
            title="Sin intentos denegados recientes"
            description="No se han registrado rechazos de acceso en las últimas 24 horas."
          />
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card overflow-hidden">
            {/* Tabla escritorio */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4">Fecha y hora</th>
                    <th className="py-3.5 px-4">Visitante / Vivienda</th>
                    <th className="py-3.5 px-4">Guardia</th>
                    <th className="py-3.5 px-4">Placas</th>
                    <th className="py-3.5 px-4">Motivo / Observaciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {denegados.map((item) => (
                    <tr key={item.id_bitacora} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatFecha(item.fecha_hora_escaneo)}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">
                          {item.visitante_nombre || 'Token no asociado'}
                        </p>
                        {item.calle && (
                          <p className="text-xs text-slate-500">
                            {item.calle} #{item.numero_exterior}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700">
                        {item.guardia_nombre || '-'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                        {item.placas_verificadas || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-rose-700 font-medium max-w-xs">
                        {item.observaciones || 'Acceso denegado'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tarjetas móvil */}
            <div className="md:hidden divide-y divide-slate-100">
              {denegados.map((item) => (
                <div key={item.id_bitacora} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-slate-900 truncate">
                        {item.visitante_nombre || 'Token no asociado'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatFecha(item.fecha_hora_escaneo)}
                      </p>
                    </div>
                    <StatusBadge variant="rose" label="Denegado" />
                  </div>
                  <p className="text-xs text-rose-800 bg-rose-50 border border-rose-100 rounded-xl p-2.5 break-words">
                    {item.observaciones || 'Acceso denegado'}
                  </p>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 min-w-0 truncate">
                      <UserCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.guardia_nombre || '-'}</span>
                    </span>
                    {item.placas_verificadas && (
                      <span className="font-mono shrink-0">{item.placas_verificadas}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
