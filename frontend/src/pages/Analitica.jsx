import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart3,
  Clock,
  Calendar,
  TrendingUp,
  FileDown,
  Search,
  FilterX,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api from '../services/api';
import { PageHeader, KpiCard, EmptyState, PRIMARY_BTN_CLASSES } from '../components/UI';

const CATEGORIAS = [
  { value: '', label: 'Todas las categorías' },
  { value: 'INVITADO', label: 'Invitado' },
  { value: 'PAQUETERIA', label: 'Paquetería' },
  { value: 'SERVICIO_TECNICO', label: 'Servicio Técnico' },
  { value: 'TRABAJADOR', label: 'Trabajador' },
];

const DONUT_COLORS = ['#14B8A6', '#4F46E5', '#0EA5E9', '#F59E0B', '#F43F5E'];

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

export default function Analitica() {
  const [filtros, setFiltros] = useState({
    desde: '',
    hasta: '',
    tipo_visitante: '',
    calle: '',
    id_guardia: '',
  });
  const [guardias, setGuardias] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [exportando, setExportando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/usuarios', { params: { rol: 'GUARDIA' } })
      .then(({ data }) => setGuardias(data.usuarios || []))
      .catch(() => {});
  }, []);

  const fetchResumen = useCallback(async (filtrosActuales) => {
    try {
      const params = buildFilterParams(filtrosActuales);
      const { data } = await api.get('/analitica/resumen', { params });
      setResumen(data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Error al cargar la analítica.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchResumen(filtros);
    }, 0);
    return () => clearTimeout(timer);
  }, [filtros, fetchResumen]);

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

  const exportarPDF = async () => {
    try {
      setExportando(true);
      setError('');
      const params = buildFilterParams(filtros);
      const response = await api.get('/analitica/exportar-pdf', {
        params,
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `reporte_analitica_${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo exportar el reporte PDF.');
    } finally {
      setExportando(false);
    }
  };

  const kpis = useMemo(() => {
    if (!resumen) {
      return {
        totalEntradas: 0,
        horaPico: 'Sin datos',
        horaPicoSub: '',
        diaPico: 'Sin datos',
        diaPicoSub: '',
      };
    }

    const totalEntradas = resumen.total_entradas || 0;

    const maxHora = (resumen.por_hora || []).reduce(
      (max, curr) => (curr.total > max.total ? curr : max),
      { hora: null, total: 0 }
    );
    const horaPico =
      maxHora.total > 0
        ? `${String(maxHora.hora).padStart(2, '0')}:00 - ${String(maxHora.hora).padStart(2, '0')}:59`
        : 'Sin datos';
    const horaPicoSub = maxHora.total > 0 ? `${maxHora.total} entradas` : 'Sin actividad';

    const maxDia = (resumen.por_dia || []).reduce(
      (max, curr) => (curr.total > max.total ? curr : max),
      { dia: null, total: 0 }
    );
    const diaPico = maxDia.total > 0 ? maxDia.dia : 'Sin datos';
    const diaPicoSub = maxDia.total > 0 ? `${maxDia.total} entradas` : 'Sin actividad';

    return { totalEntradas, horaPico, horaPicoSub, diaPico, diaPicoSub };
  }, [resumen]);

  const dataPorHora = useMemo(
    () =>
      (resumen?.por_hora || []).map((h) => ({
        label: `${String(h.hora).padStart(2, '0')}h`,
        total: h.total,
      })),
    [resumen]
  );

  const dataPorDia = useMemo(
    () =>
      (resumen?.por_dia || []).map((d) => ({
        dia: d.dia.slice(0, 3),
        nombreCompleto: d.dia,
        total: d.total,
      })),
    [resumen]
  );

  const dataCategoria = useMemo(
    () =>
      (resumen?.por_categoria || []).map((c) => ({
        name: c.tipo_visitante.replace('_', ' '),
        value: c.total,
        porcentaje: c.porcentaje,
      })),
    [resumen]
  );

  const hayFiltros =
    filtros.desde ||
    filtros.hasta ||
    filtros.tipo_visitante ||
    filtros.calle ||
    filtros.id_guardia;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analítica de Accesos"
        subtitle="Métricas operativas por horario, día de la semana y categoría de visitante (America/Mazatlan)."
        actions={
          <button
            type="button"
            onClick={exportarPDF}
            disabled={exportando || cargando}
            className={PRIMARY_BTN_CLASSES}
          >
            {exportando ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generando PDF...</span>
              </>
            ) : (
              <>
                <FileDown className="w-4 h-4" />
                <span>Exportar PDF</span>
              </>
            )}
          </button>
        }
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
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-28 bg-white border border-slate-200/80 rounded-2xl" />
            <div className="h-28 bg-white border border-slate-200/80 rounded-2xl" />
            <div className="h-28 bg-white border border-slate-200/80 rounded-2xl" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-80 bg-white border border-slate-200/80 rounded-2xl lg:col-span-2" />
            <div className="h-80 bg-white border border-slate-200/80 rounded-2xl" />
            <div className="h-80 bg-white border border-slate-200/80 rounded-2xl" />
          </div>
        </div>
      ) : (
        <>
          {/* Tarjetas KPI */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <KpiCard
              icon={TrendingUp}
              tint="teal"
              label="Total de entradas"
              value={kpis.totalEntradas}
              subtitle="Ingresos autorizados"
            />
            <KpiCard
              icon={Clock}
              tint="amber"
              label="Hora pico"
              value={kpis.horaPico}
              subtitle={kpis.horaPicoSub}
            />
            <KpiCard
              icon={Calendar}
              tint="indigo"
              label="Día de mayor afluencia"
              value={kpis.diaPico}
              subtitle={kpis.diaPicoSub}
            />
          </div>

          {/* Gráficas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Barras por hora */}
            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-5 lg:col-span-2">
              <h2 className="font-display text-sm font-bold text-slate-900 mb-1">
                Entradas por hora del día
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Distribución horaria de ingresos registrados
              </p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dataPorHora} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1220',
                        borderColor: '#1e293b',
                        borderRadius: '0.75rem',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#5eead4' }}
                      labelStyle={{ color: '#cbd5e1', fontWeight: 600 }}
                    />
                    <Bar dataKey="total" name="Entradas" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Barras por día */}
            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-5">
              <h2 className="font-display text-sm font-bold text-slate-900 mb-1">
                Entradas por día de la semana
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Comparativa semanal de flujo vehicular y peatonal
              </p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dataPorDia} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="dia" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1220',
                        borderColor: '#1e293b',
                        borderRadius: '0.75rem',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#a5b4fc' }}
                      labelStyle={{ color: '#cbd5e1', fontWeight: 600 }}
                    />
                    <Bar dataKey="total" name="Entradas" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Dona por categoría */}
            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-5">
              <h2 className="font-display text-sm font-bold text-slate-900 mb-1">
                Entradas por categoría
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Proporción según el tipo de visitante
              </p>
              {dataCategoria.length === 0 ? (
                <div className="h-72 flex items-center justify-center">
                  <EmptyState
                    icon={BarChart3}
                    title="Sin datos de categorías"
                    description="No hay entradas registradas con los filtros aplicados."
                  />
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dataCategoria}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={58}
                        outerRadius={92}
                        paddingAngle={3}
                      >
                        {dataCategoria.map((_, idx) => (
                          <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name, item) => [
                          `${value} (${item.payload.porcentaje}%)`,
                          name,
                        ]}
                        contentStyle={{
                          backgroundColor: '#0B1220',
                          borderColor: '#1e293b',
                          borderRadius: '0.75rem',
                          color: '#f8fafc',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: '#5eead4' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
