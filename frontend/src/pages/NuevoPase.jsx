import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import {
  QrCode,
  Download,
  Share2,
  PlusCircle,
  ArrowLeft,
  Home,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Clock,
  Car,
} from 'lucide-react';
import api from '../services/api';
import { PageHeader, EmptyState, StatusBadge, PRIMARY_BTN_CLASSES } from '../components/UI';

const TIPOS_VISITANTE = [
  { value: 'INVITADO', label: 'Invitado' },
  { value: 'PAQUETERIA', label: 'Paquetería' },
  { value: 'SERVICIO_TECNICO', label: 'Servicio Técnico' },
  { value: 'TRABAJADOR', label: 'Trabajador' },
];

const TIPOS_PASE = [
  { value: 'UNICO', label: 'Único (1 entrada y salida)' },
  { value: 'RECURRENTE', label: 'Recurrente (múltiples entradas en vigencia)' },
];

function formatDatetimeLocal(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatFechaLegible(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function NuevoPase() {
  const [viviendas, setViviendas] = useState([]);
  const [cargandoViviendas, setCargandoViviendas] = useState(true);
  const [errorViviendas, setErrorViviendas] = useState('');

  const [idVivienda, setIdVivienda] = useState('');
  const [nombreVisitante, setNombreVisitante] = useState('');
  const [tipoVisitante, setTipoVisitante] = useState('INVITADO');
  const [identificacion, setIdentificacion] = useState('');
  const [placas, setPlacas] = useState('');
  const [tipoPase, setTipoPase] = useState('UNICO');
  const [fechaInicio, setFechaInicio] = useState(() => formatDatetimeLocal(new Date()));
  const [fechaExpiracion, setFechaExpiracion] = useState(() =>
    formatDatetimeLocal(new Date(Date.now() + 4 * 60 * 60 * 1000))
  );

  const [enviando, setEnviando] = useState(false);
  const [errorForm, setErrorForm] = useState('');
  const [paseCreado, setPaseCreado] = useState(null);
  const [avisoCompartir, setAvisoCompartir] = useState('');

  const qrCanvasRef = useRef(null);

  useEffect(() => {
    let cancelado = false;
    api
      .get('/viviendas')
      .then(({ data }) => {
        if (cancelado) return;
        const lista = data.viviendas || [];
        setViviendas(lista);
        const activa = lista.find((v) => v.estatus === 'ACTIVO') || lista[0];
        if (activa) {
          setIdVivienda(String(activa.id_vivienda));
        }
        setCargandoViviendas(false);
      })
      .catch((err) => {
        if (cancelado) return;
        setErrorViviendas(err.response?.data?.error || 'No se pudieron cargar tus viviendas.');
        setCargandoViviendas(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorForm('');

    if (!idVivienda) {
      setErrorForm('Debes seleccionar una vivienda.');
      return;
    }

    if (!nombreVisitante.trim()) {
      setErrorForm('El nombre del visitante es obligatorio.');
      return;
    }

    const inicioDate = new Date(fechaInicio);
    const expDate = new Date(fechaExpiracion);

    if (isNaN(inicioDate.getTime()) || isNaN(expDate.getTime())) {
      setErrorForm('Ingresa fechas válidas de inicio y expiración.');
      return;
    }

    if (expDate <= inicioDate) {
      setErrorForm('La fecha de expiración debe ser posterior a la fecha de inicio.');
      return;
    }

    try {
      setEnviando(true);
      const payload = {
        id_vivienda: Number(idVivienda),
        tipo_pase: tipoPase,
        fecha_inicio_valida: inicioDate.toISOString(),
        fecha_expiracion: expDate.toISOString(),
        visitante: {
          nombre_completo: nombreVisitante.trim(),
          tipo_visitante: tipoVisitante,
          identificacion_oficial: identificacion.trim() || undefined,
          placas_vehiculo: placas.trim().toUpperCase() || undefined,
        },
      };

      const { data } = await api.post('/pases', payload);
      setPaseCreado(data.pase);
    } catch (err) {
      setErrorForm(err.response?.data?.error || 'Error al generar el pase. Intenta nuevamente.');
    } finally {
      setEnviando(false);
    }
  };

  const getNombreArchivo = () => {
    const slug = (paseCreado?.visitante?.nombre_completo || 'visitante')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/(^-|-$)/g, '');
    return `pase-${slug || 'acceso'}.png`;
  };

  const descargarPNG = () => {
    const canvas = qrCanvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = url;
    link.download = getNombreArchivo();
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const compartirQR = () => {
    setAvisoCompartir('');
    const canvas = qrCanvasRef.current;
    if (!canvas) return;

    if (!navigator.share) {
      descargarPNG();
      setAvisoCompartir('Tu navegador no admite compartir directamente; se descargó el PNG.');
      return;
    }

    canvas.toBlob(async (blob) => {
      if (!blob) {
        descargarPNG();
        return;
      }

      const file = new File([blob], getNombreArchivo(), { type: 'image/png' });

      if (navigator.canShare && !navigator.canShare({ files: [file] })) {
        descargarPNG();
        setAvisoCompartir('Tu dispositivo no permite compartir archivos; se descargó el PNG.');
        return;
      }

      try {
        await navigator.share({
          title: `Pase PrivadaPass - ${paseCreado.visitante?.nombre_completo}`,
          text: `Pase de acceso para ${paseCreado.visitante?.nombre_completo}. Vigencia: ${formatFechaLegible(paseCreado.fecha_inicio_valida)} al ${formatFechaLegible(paseCreado.fecha_expiracion)}.`,
          files: [file],
        });
      } catch (err) {
        if (err.name !== 'AbortError') {
          descargarPNG();
        }
      }
    }, 'image/png');
  };

  const resetForm = () => {
    const nuevoInicio = new Date();
    const nuevaExp = new Date(nuevoInicio.getTime() + 4 * 60 * 60 * 1000);
    setNombreVisitante('');
    setTipoVisitante('INVITADO');
    setIdentificacion('');
    setPlacas('');
    setTipoPase('UNICO');
    setFechaInicio(formatDatetimeLocal(nuevoInicio));
    setFechaExpiracion(formatDatetimeLocal(nuevaExp));
    setPaseCreado(null);
    setErrorForm('');
    setAvisoCompartir('');
  };

  if (paseCreado) {
    return (
      <div className="max-w-md mx-auto animate-page-enter">
        {/* Tarjeta tipo credencial de acceso */}
        <div className="bg-white rounded-2xl shadow-card border border-slate-200/80 overflow-hidden">
          {/* Cabecera oscura tipo credencial */}
          <div className="bg-gradient-to-r from-[#0B1220] via-[#13203D] to-indigo-950 px-5 py-4 text-white flex items-center justify-between gap-2 relative overflow-hidden">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#14B8A6] to-indigo-600 flex items-center justify-center shrink-0 ring-1 ring-white/20">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold tracking-tight leading-none truncate">
                  PrivadaPass
                </p>
                <p className="text-[11px] text-teal-300 mt-1 leading-none">
                  Credencial de Acceso
                </p>
              </div>
            </div>
            <StatusBadge variant="teal" label={`Pase ${paseCreado.tipo_pase}`} />
          </div>

          <div className="p-5 sm:p-7 text-center">
            <div className="flex justify-center mb-2.5">
              <StatusBadge variant="emerald" label="Pase autorizado y listo" />
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 break-words">
              {paseCreado.visitante?.nombre_completo}
            </h1>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-1">
              {paseCreado.visitante?.tipo_visitante?.replace('_', ' ')}
            </p>

            {/* Contenedor QR grande */}
            <div className="my-5 flex justify-center">
              <div className="bg-white p-3.5 rounded-2xl border-2 border-slate-200/90 shadow-sm inline-block">
                <QRCodeCanvas
                  ref={qrCanvasRef}
                  value={paseCreado.codigo_token}
                  size={240}
                  bgColor="#ffffff"
                  fgColor="#0B1220"
                  level="H"
                  marginSize={4}
                />
              </div>
            </div>

            {/* Datos de la credencial */}
            <div className="bg-slate-50 rounded-2xl p-4 text-left text-xs border border-slate-200/80 space-y-2 mb-5">
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 inline-flex items-center gap-1.5 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-teal-600" />
                  Inicio válido
                </span>
                <span className="font-semibold text-slate-900 text-right">
                  {formatFechaLegible(paseCreado.fecha_inicio_valida)}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 inline-flex items-center gap-1.5 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-indigo-600" />
                  Expiración
                </span>
                <span className="font-semibold text-slate-900 text-right">
                  {formatFechaLegible(paseCreado.fecha_expiracion)}
                </span>
              </div>
              {paseCreado.visitante?.placas_vehiculo && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 inline-flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5 text-slate-500" />
                    Placas
                  </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {paseCreado.visitante.placas_vehiculo}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200/80">
                <span className="text-[11px] font-medium text-slate-500 block mb-0.5">
                  Token de acceso
                </span>
                <code className="text-[11px] text-slate-700 break-all font-mono">
                  {paseCreado.codigo_token}
                </code>
              </div>
            </div>

            {avisoCompartir && (
              <div className="flex items-center gap-2 text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-xl px-3.5 py-2.5 mb-4 text-left">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-teal-600" />
                <span>{avisoCompartir}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
              <button
                type="button"
                onClick={descargarPNG}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0B1220] hover:bg-slate-800 text-white text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Descargar PNG</span>
              </button>
              <button
                type="button"
                onClick={compartirQR}
                className={`${PRIMARY_BTN_CLASSES} w-full rounded-xl`}
              >
                <Share2 className="w-4 h-4" />
                <span>Compartir</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4 border-t border-slate-100 text-sm">
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1.5 text-teal-700 hover:text-teal-900 font-semibold cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Generar otro pase</span>
              </button>
              <Link
                to="/mis-pases"
                className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-medium"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Ir a Mis pases</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader
        title="Nuevo Pase de Acceso"
        subtitle="Genera un código QR para autorizar el ingreso de un visitante a tu vivienda."
      />

      <div className="bg-white rounded-2xl shadow-card border border-slate-200/80 p-5 sm:p-8">
        {errorViviendas && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorViviendas}</span>
          </div>
        )}

        {errorForm && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorForm}</span>
          </div>
        )}

        {cargandoViviendas ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-11 bg-slate-100 rounded-xl" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="h-11 bg-slate-100 rounded-xl" />
              <div className="h-11 bg-slate-100 rounded-xl" />
            </div>
            <div className="h-11 bg-slate-100 rounded-xl" />
            <div className="h-12 bg-slate-200 rounded-xl" />
          </div>
        ) : viviendas.length === 0 ? (
          <EmptyState
            icon={Home}
            title="Sin viviendas asignadas"
            description="Contacta al administrador para vincular tu domicilio antes de generar pases."
          />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Vivienda
              </label>
              <select
                value={idVivienda}
                onChange={(e) => setIdVivienda(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent transition-all duration-150"
              >
                {viviendas.map((v) => (
                  <option key={v.id_vivienda} value={v.id_vivienda}>
                    {v.calle} #{v.numero_exterior} {v.estatus !== 'ACTIVO' ? `(${v.estatus})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Nombre del visitante *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Carlos Mendoza"
                  value={nombreVisitante}
                  onChange={(e) => setNombreVisitante(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent transition-all duration-150"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Categoría *
                </label>
                <select
                  value={tipoVisitante}
                  onChange={(e) => setTipoVisitante(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent transition-all duration-150"
                >
                  {TIPOS_VISITANTE.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Identificación oficial (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. INE / Licencia"
                  value={identificacion}
                  onChange={(e) => setIdentificacion(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent transition-all duration-150"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Placas del vehículo (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. VSL-452-A"
                  value={placas}
                  onChange={(e) => setPlacas(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-300/90 rounded-xl text-sm font-mono uppercase text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent transition-all duration-150"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Tipo de pase *
              </label>
              <select
                value={tipoPase}
                onChange={(e) => setTipoPase(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent transition-all duration-150"
              >
                {TIPOS_PASE.map((tp) => (
                  <option key={tp.value} value={tp.value}>
                    {tp.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Inicio de vigencia *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent transition-all duration-150"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Expiración *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={fechaExpiracion}
                  onChange={(e) => setFechaExpiracion(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent transition-all duration-150"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={enviando}
                className={`${PRIMARY_BTN_CLASSES} w-full py-3`}
              >
                {enviando ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generando pase...</span>
                  </>
                ) : (
                  <>
                    <QrCode className="w-4 h-4" />
                    <span>Generar Pase QR</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
