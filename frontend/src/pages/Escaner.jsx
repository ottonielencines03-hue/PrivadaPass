import { useState, useEffect, useRef, useCallback } from 'react';
import { Html5Qrcode, Html5QrcodeScannerState } from 'html5-qrcode';
import {
  Camera,
  CheckCircle2,
  XCircle,
  KeyRound,
  RefreshCw,
  Loader2,
  AlertCircle,
  ScanLine,
} from 'lucide-react';
import api from '../services/api';
import { PageHeader, PRIMARY_BTN_CLASSES } from '../components/UI';

const READER_ELEMENT_ID = 'privadapass-qr-reader';

export default function Escaner() {
  const [placas, setPlacas] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [tokenManual, setTokenManual] = useState('');

  const [estadoCamara, setEstadoCamara] = useState('iniciando');
  const [errorCamara, setErrorCamara] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [errorPeticion, setErrorPeticion] = useState('');

  const placasRef = useRef('');
  const observacionesRef = useRef('');
  const scannerRef = useRef(null);
  const bloqueadoRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    placasRef.current = placas;
  }, [placas]);

  useEffect(() => {
    observacionesRef.current = observaciones;
  }, [observaciones]);

  const pausarEscaner = () => {
    const scanner = scannerRef.current;
    if (!scanner) return;
    try {
      if (scanner.getState() === Html5QrcodeScannerState.SCANNING) {
        scanner.pause(true);
      }
    } catch {
      // ignore
    }
  };

  const procesarEscaneo = useCallback(async (codigoToken) => {
    const tokenLimpio = (codigoToken || '').trim();
    if (!tokenLimpio) return;

    bloqueadoRef.current = true;
    pausarEscaner();
    setProcesando(true);
    setErrorPeticion('');

    try {
      const { data } = await api.post('/accesos/escanear', {
        codigo_token: tokenLimpio,
        placas_verificadas: placasRef.current.trim(),
        observaciones: observacionesRef.current.trim(),
      });
      if (mountedRef.current) {
        setResultado(data);
      }
    } catch (err) {
      if (mountedRef.current) {
        const msg = err.response?.data?.error || 'Error de conexión al validar el pase.';
        setErrorPeticion(msg);
        bloqueadoRef.current = false;
        try {
          if (scannerRef.current?.getState() === Html5QrcodeScannerState.PAUSED) {
            scannerRef.current.resume();
          }
        } catch {
          // ignore
        }
      }
    } finally {
      if (mountedRef.current) {
        setProcesando(false);
      }
    }
  }, []);

  const iniciarCamara = useCallback(async () => {
    if (!mountedRef.current) return;

    try {
      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode(READER_ELEMENT_ID, false);
      }

      const scanner = scannerRef.current;
      const state = scanner.getState();

      if (state === Html5QrcodeScannerState.SCANNING) {
        setEstadoCamara('activa');
        return;
      }

      if (state === Html5QrcodeScannerState.PAUSED) {
        scanner.resume();
        setEstadoCamara('activa');
        return;
      }

      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          aspectRatio: 1.0,
        },
        (decodedText) => {
          if (bloqueadoRef.current) return;
          procesarEscaneo(decodedText);
        },
        () => {}
      );

      if (mountedRef.current) {
        setEstadoCamara('activa');
        setErrorCamara('');
      }
    } catch {
      if (mountedRef.current) {
        setEstadoCamara('error');
        setErrorCamara(
          'No se pudo acceder a la cámara trasera. Verifica los permisos o utiliza el ingreso manual del token.'
        );
      }
    }
  }, [procesarEscaneo]);

  const handleReintentarCamara = () => {
    setEstadoCamara('iniciando');
    setErrorCamara('');
    iniciarCamara();
  };

  useEffect(() => {
    mountedRef.current = true;
    const timer = setTimeout(() => {
      iniciarCamara();
    }, 0);

    return () => {
      clearTimeout(timer);
      mountedRef.current = false;
      const scanner = scannerRef.current;
      if (scanner) {
        try {
          const state = scanner.getState();
          if (
            state === Html5QrcodeScannerState.SCANNING ||
            state === Html5QrcodeScannerState.PAUSED
          ) {
            scanner
              .stop()
              .then(() => {
                try {
                  scanner.clear();
                } catch {
                  // ignore
                }
              })
              .catch(() => {});
          }
        } catch {
          // ignore
        }
      }
    };
  }, [iniciarCamara]);

  const handleEscanearOtro = () => {
    setResultado(null);
    setErrorPeticion('');
    setPlacas('');
    setObservaciones('');
    setTokenManual('');
    bloqueadoRef.current = false;

    const scanner = scannerRef.current;
    if (scanner) {
      try {
        const state = scanner.getState();
        if (state === Html5QrcodeScannerState.PAUSED) {
          scanner.resume();
          setEstadoCamara('activa');
          return;
        }
      } catch {
        // fallback below
      }
    }
    iniciarCamara();
  };

  const handleSubmitManual = (e) => {
    e.preventDefault();
    if (!tokenManual.trim() || procesando) return;
    procesarEscaneo(tokenManual);
  };

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <PageHeader
        title="Escáner de Caseta"
        subtitle="Escanea el código QR del visitante o ingresa el token manualmente para registrar entrada o salida."
      />

      {/* Campos de verificación antes de confirmar/escanear */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-700">
            Datos de verificación (opcionales)
          </h2>
          <span className="text-[11px] font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
            Se envían al validar
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Placas verificadas
            </label>
            <input
              type="text"
              placeholder="Ej. ABC-123-D"
              value={placas}
              onChange={(e) => setPlacas(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300/90 rounded-xl text-sm font-mono uppercase text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Observaciones
            </label>
            <input
              type="text"
              placeholder="Ej. Acompañante adicional"
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300/90 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
            />
          </div>
        </div>
      </div>

      {errorPeticion && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorPeticion}</span>
        </div>
      )}

      {/* Visor de cámara */}
      <div className="bg-[#0B1220] rounded-2xl overflow-hidden shadow-card border border-slate-200/80 relative">
        <div id={READER_ELEMENT_ID} className="w-full min-h-[260px] bg-[#0B1220]" />

        {estadoCamara === 'iniciando' && (
          <div className="absolute inset-0 bg-[#0B1220]/90 backdrop-blur-sm flex flex-col items-center justify-center text-white p-6 text-center">
            <Loader2 className="w-8 h-8 text-[#14B8A6] animate-spin mb-3" />
            <p className="text-sm font-medium text-slate-200">Iniciando cámara trasera...</p>
          </div>
        )}

        {estadoCamara === 'error' && (
          <div className="p-6 text-center bg-[#0B1220] text-slate-200 space-y-3">
            <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-400/30 flex items-center justify-center mx-auto">
              <Camera className="w-6 h-6 text-amber-400" />
            </div>
            <p className="text-sm text-amber-200 font-medium leading-relaxed">{errorCamara}</p>
            <button
              type="button"
              onClick={handleReintentarCamara}
              className={`${PRIMARY_BTN_CLASSES} text-xs rounded-xl`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reintentar cámara</span>
            </button>
          </div>
        )}
      </div>

      {/* Ingreso alterno manual */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4 sm:p-5">
        <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5 text-teal-600" />
          <span>Ingreso manual de token</span>
        </h2>
        <form onSubmit={handleSubmitManual} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            placeholder="Pega o escribe el codigo_token (UUID)..."
            value={tokenManual}
            onChange={(e) => setTokenManual(e.target.value)}
            className="flex-1 min-w-0 px-3.5 py-2.5 bg-slate-50 border border-slate-300/90 rounded-xl text-sm font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent"
          />
          <button
            type="submit"
            disabled={procesando || !tokenManual.trim()}
            className={`${PRIMARY_BTN_CLASSES} rounded-xl shrink-0`}
          >
            {procesando ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Validando...</span>
              </>
            ) : (
              <>
                <ScanLine className="w-4 h-4" />
                <span>Confirmar</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Overlay de procesando */}
      {procesando && (
        <div className="fixed inset-0 z-40 bg-[#0B1220]/80 backdrop-blur-sm flex flex-col items-center justify-center text-white">
          <Loader2 className="w-12 h-12 text-[#14B8A6] animate-spin mb-4" />
          <p className="font-display text-lg font-bold">Validando pase...</p>
        </div>
      )}

      {/* Resultado a pantalla completa */}
      {resultado && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-between p-5 sm:p-10 text-white animate-page-enter ${
            resultado.permitido
              ? 'bg-gradient-to-b from-emerald-600 to-emerald-700'
              : 'bg-gradient-to-b from-rose-600 to-rose-700'
          }`}
        >
          <div />

          <div className="max-w-md w-full text-center space-y-6">
            <div className="w-24 h-24 rounded-full bg-white/20 ring-4 ring-white/15 flex items-center justify-center mx-auto shadow-lg">
              {resultado.permitido ? (
                <CheckCircle2 className="w-14 h-14 text-white" />
              ) : (
                <XCircle className="w-14 h-14 text-white" />
              )}
            </div>

            <div>
              <span className="inline-block px-4 py-1 rounded-full bg-black/25 text-xs font-bold tracking-widest uppercase mb-2.5">
                {resultado.movimiento}
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                {resultado.permitido
                  ? `${resultado.movimiento} PERMITIDA`
                  : 'ACCESO DENEGADO'}
              </h2>
              <p className="mt-2 text-base sm:text-lg font-medium text-white/95">
                {resultado.motivo}
              </p>
            </div>

            {resultado.pase && (
              <div className="bg-black/25 backdrop-blur-md rounded-2xl p-5 text-left space-y-3 border border-white/20 shadow-lg">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-white/75 block">
                    Visitante
                  </span>
                  <span className="font-display text-lg font-bold text-white break-words">
                    {resultado.pase.visitante}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1 border-t border-white/15">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-white/75 block">
                      Categoría
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {resultado.pase.tipo_visitante?.replace('_', ' ')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-white/75 block">
                      Vivienda destino
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {resultado.pase.vivienda}
                    </span>
                  </div>
                </div>
                {resultado.pase.placas_registradas && (
                  <div className="pt-1 border-t border-white/15">
                    <span className="text-[11px] uppercase tracking-wider text-white/75 block">
                      Placas registradas
                    </span>
                    <span className="text-sm font-mono font-bold text-white">
                      {resultado.pase.placas_registradas}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="w-full max-w-md pt-4">
            <button
              type="button"
              onClick={handleEscanearOtro}
              className="w-full inline-flex items-center justify-center gap-2 py-4 px-6 rounded-2xl bg-white text-[#0B1220] font-display font-bold text-base sm:text-lg shadow-xl hover:bg-slate-100 active:scale-[0.99] transition-all cursor-pointer"
            >
              <RefreshCw className="w-5 h-5" />
              <span>Escanear otro</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
