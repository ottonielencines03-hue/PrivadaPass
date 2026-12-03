import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Plus,
  QrCode,
  XCircle,
  Ticket,
  MapPin,
  Clock,
  Car,
  AlertCircle,
  Loader2,
  X,
  ShieldCheck,
} from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  StatusBadge,
  EmptyState,
  SkeletonCards,
  PRIMARY_BTN_CLASSES,
} from '../components/UI';

const TABS = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'PENDIENTE', label: 'Pendiente' },
  { key: 'EN_PRIVADA', label: 'En privada' },
  { key: 'FINALIZADO', label: 'Finalizado' },
  { key: 'CANCELADO_EXPIRADO', label: 'Cancelado/Expirado' },
];

const ESTADO_VARIANT = {
  PENDIENTE: 'amber',
  EN_PRIVADA: 'teal',
  FINALIZADO: 'emerald',
  CANCELADO: 'slate',
  EXPIRADO: 'rose',
};

function formatFecha(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export default function MisPases() {
  const [tabActivo, setTabActivo] = useState('TODOS');
  const [pases, setPases] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const [paseQR, setPaseQR] = useState(null);
  const [paseACancelar, setPaseACancelar] = useState(null);
  const [cancelando, setCancelando] = useState(false);

  const fetchPases = useCallback(async (tab) => {
    const params = {};
    if (['PENDIENTE', 'EN_PRIVADA', 'FINALIZADO'].includes(tab)) {
      params.estado = tab;
    }
    const { data } = await api.get('/pases/mis-pases', { params });
    let lista = data.pases || [];
    if (tab === 'CANCELADO_EXPIRADO') {
      lista = lista.filter((p) => p.estado_pase === 'CANCELADO' || p.estado_pase === 'EXPIRADO');
    }
    return lista;
  }, []);

  useEffect(() => {
    let cancelado = false;
    fetchPases(tabActivo)
      .then((lista) => {
        if (!cancelado) {
          setPases(lista);
          setError('');
          setCargando(false);
        }
      })
      .catch((err) => {
        if (!cancelado) {
          setError(err.response?.data?.error || 'Error al cargar tus pases.');
          setCargando(false);
        }
      });
    return () => {
      cancelado = true;
    };
  }, [tabActivo, fetchPases]);

  const handleCambiarTab = (key) => {
    setCargando(true);
    setTabActivo(key);
  };

  const confirmarCancelacion = async () => {
    if (!paseACancelar) return;
    try {
      setCancelando(true);
      await api.patch(`/pases/${paseACancelar.id_pase}/cancelar`);
      setPaseACancelar(null);
      const lista = await fetchPases(tabActivo);
      setPases(lista);
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo cancelar el pase.');
      setPaseACancelar(null);
    } finally {
      setCancelando(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mis Pases"
        subtitle="Consulta y gestiona las credenciales QR generadas para tus visitantes."
        actions={
          <Link to="/nuevo-pase" className={PRIMARY_BTN_CLASSES}>
            <Plus className="w-4 h-4" />
            <span>Nuevo pase</span>
          </Link>
        }
      />

      {/* Tabs de filtro */}
      <div className="flex overflow-x-auto gap-1.5 pb-1.5 border-b border-slate-200/80">
        {TABS.map((tab) => {
          const activo = tabActivo === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleCambiarTab(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all duration-150 cursor-pointer ${
                activo
                  ? 'bg-[#0B1220] text-teal-300 font-semibold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {cargando ? (
        <SkeletonCards count={6} />
      ) : pases.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="No hay pases en esta categoría"
          description="Genera un nuevo código QR para autorizar el ingreso de tus invitados o proveedores."
          action={
            <Link to="/nuevo-pase" className={PRIMARY_BTN_CLASSES}>
              <Plus className="w-4 h-4" />
              <span>Crear pase</span>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pases.map((pase) => (
            <div
              key={pase.id_pase}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 flex flex-col justify-between space-y-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-slate-900 truncate">
                      {pase.visitante_nombre}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {pase.tipo_visitante?.replace('_', ' ')} &bull; {pase.tipo_pase}
                    </p>
                  </div>
                  <StatusBadge
                    variant={ESTADO_VARIANT[pase.estado_pase] || 'slate'}
                    label={pase.estado_pase.replace('_', ' ')}
                  />
                </div>

                <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 space-y-1.5 border border-slate-200/60">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span className="truncate font-medium text-slate-700">
                      {pase.calle} #{pase.numero_exterior}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span className="truncate">
                      {formatFecha(pase.fecha_inicio_valida)} &rarr; {formatFecha(pase.fecha_expiracion)}
                    </span>
                  </div>
                  {pase.placas_vehiculo && (
                    <div className="flex items-center gap-2">
                      <Car className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="font-mono font-semibold text-slate-800">
                        {pase.placas_vehiculo}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPaseQR(pase)}
                  className={`${PRIMARY_BTN_CLASSES} flex-1 py-2 px-3 rounded-xl text-xs`}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Ver QR</span>
                </button>
                {pase.estado_pase === 'PENDIENTE' && (
                  <button
                    type="button"
                    onClick={() => setPaseACancelar(pase)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancelar</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Ver QR: tarjeta tipo credencial */}
      {paseQR && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1220]/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPaseQR(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200/80 shadow-2xl max-w-sm w-full overflow-hidden relative animate-page-enter"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera oscura de credencial */}
            <div className="bg-gradient-to-r from-[#0B1220] via-[#13203D] to-indigo-950 px-5 py-4 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#14B8A6] to-indigo-600 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold leading-none">PrivadaPass</p>
                  <p className="text-[10px] text-teal-300 mt-1 leading-none">
                    Pase {paseQR.tipo_pase}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaseQR(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 text-center space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-center">
                  <StatusBadge
                    variant={ESTADO_VARIANT[paseQR.estado_pase] || 'slate'}
                    label={paseQR.estado_pase.replace('_', ' ')}
                  />
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {paseQR.visitante_nombre}
                </h3>
                <p className="text-xs text-slate-500">
                  {paseQR.tipo_visitante?.replace('_', ' ')} &bull; {paseQR.calle} #{paseQR.numero_exterior}
                </p>
              </div>

              <div className="flex justify-center">
                <div className="bg-white p-3 rounded-2xl border-2 border-slate-200 shadow-sm inline-block">
                  <QRCodeCanvas
                    value={paseQR.codigo_token}
                    size={215}
                    bgColor="#ffffff"
                    fgColor="#0B1220"
                    level="H"
                    marginSize={4}
                  />
                </div>
              </div>

              <div className="text-xs text-slate-600 space-y-1 bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                <p>
                  <span className="font-semibold text-slate-800">Vigencia:</span>{' '}
                  {formatFecha(paseQR.fecha_inicio_valida)} - {formatFecha(paseQR.fecha_expiracion)}
                </p>
                <p className="font-mono text-[11px] text-slate-500 break-all">
                  {paseQR.codigo_token}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPaseQR(null)}
                className="w-full py-2.5 rounded-xl bg-[#0B1220] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Cerrar credencial
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirmación Cancelar */}
      {paseACancelar && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1220]/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !cancelando && setPaseACancelar(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200/80 shadow-2xl max-w-sm w-full p-6 space-y-4 animate-page-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              Cancelar pase de acceso
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Estás por cancelar el pase de{' '}
              <span className="font-semibold text-slate-900">
                {paseACancelar.visitante_nombre}
              </span>
              . El código QR dejará de ser válido inmediatamente.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={cancelando}
                onClick={() => setPaseACancelar(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                Volver
              </button>
              <button
                type="button"
                disabled={cancelando}
                onClick={confirmarCancelacion}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors"
              >
                {cancelando && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{cancelando ? 'Cancelando...' : 'Sí, cancelar'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
