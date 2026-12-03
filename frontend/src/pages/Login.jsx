import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  QrCode,
  Activity,
  FileCheck2,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';

export default function Login() {
  const { login, usuario } = useAuth();
  const navigate = useNavigate();

  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const redirigirPorRol = useCallback(
    (rol) => {
      switch (rol) {
        case 'RESIDENTE':
          navigate('/mis-pases', { replace: true });
          break;
        case 'GUARDIA':
          navigate('/escaner', { replace: true });
          break;
        case 'ADMIN':
          navigate('/presencia', { replace: true });
          break;
        default:
          navigate('/', { replace: true });
      }
    },
    [navigate]
  );

  useEffect(() => {
    if (usuario) {
      redirigirPorRol(usuario.rol);
    }
  }, [usuario, redirigirPorRol]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!correo.trim() || !password) {
      setError('Por favor ingresa tu correo y contraseña.');
      return;
    }

    try {
      setCargando(true);
      const user = await login(correo.trim(), password);
      redirigirPorRol(user.rol);
    } catch (err) {
      const mensaje =
        err.response?.data?.error ||
        err.message ||
        'Error al conectar con el servidor. Verifica tus credenciales.';
      setError(mensaje);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#0B1220] lg:bg-slate-50">
      {/* Columna izquierda oscura (solo escritorio) */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-[#0B1220] via-[#111C38] to-indigo-950 text-white p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-security-grid opacity-80 pointer-events-none" />
        <div className="absolute -top-28 -right-24 w-96 h-96 bg-[#14B8A6]/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-28 -left-24 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />

        {/* Marca */}
        <div className="relative z-10">
          <Logo variant="completo" size={44} tema="oscuro" />
          <span className="text-xs font-medium text-teal-300 mt-2 block pl-14">
            Seguridad Residencial Inteligente
          </span>
        </div>

        {/* Lema y 3 puntos de valor */}
        <div className="relative z-10 max-w-lg space-y-8 my-auto py-8">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold text-teal-200 mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-[#14B8A6]" />
              Control de acceso verificado
            </span>
            <h1 className="font-display text-3xl xl:text-4xl font-bold tracking-tight text-white leading-tight">
              Acceso fluido para tus visitas. Control total para tu privada.
            </h1>
            <p className="mt-3 text-slate-300 text-sm leading-relaxed">
              Centraliza autorizaciones digitales, validación en caseta y supervisión operativa en tiempo real desde un solo lugar.
            </p>
          </div>

          <div className="space-y-3.5">
            <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 transition-colors duration-200 hover:bg-white/[0.08]">
              <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-400/25 flex items-center justify-center shrink-0 text-[#14B8A6]">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-white">
                  Pases QR con vigencia programada
                </h2>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Genera accesos únicos o recurrentes con validación criptográfica instantánea en puerta.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 transition-colors duration-200 hover:bg-white/[0.08]">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/25 flex items-center justify-center shrink-0 text-indigo-300">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-white">
                  Presencia y alertas en vivo
                </h2>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Monitorea quién permanece dentro de la privada y detecta excesos de horario al instante.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 transition-colors duration-200 hover:bg-white/[0.08]">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center shrink-0 text-emerald-300">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-white">
                  Bitácora auditable y reportes PDF
                </h2>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Historial completo de entradas, salidas, denegaciones y métricas descargables por período.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          PrivadaPass &bull; Plataforma de Seguridad Residencial
        </p>
      </div>

      {/* Columna derecha: en móvil sobre fondo oscuro navy, en escritorio sobre slate-50 */}
      <div className="relative flex flex-col justify-center items-center px-4 py-10 sm:px-8 lg:px-12 bg-[#0B1220] bg-security-grid lg:bg-none lg:bg-slate-50 overflow-hidden">
        <div className="lg:hidden absolute -top-24 -right-24 w-72 h-72 bg-[#14B8A6]/15 rounded-full blur-3xl pointer-events-none" />
        <div className="lg:hidden absolute -bottom-24 -left-24 w-72 h-72 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 w-full max-w-md space-y-6 animate-page-enter">
          {/* Marca móvil */}
          <div className="lg:hidden flex flex-col items-center text-center">
            <Logo variant="completo" size={44} tema="oscuro" />
            <p className="text-xs text-teal-300 mt-2">Control de accesos residencial</p>
          </div>

          {/* Tarjeta del formulario */}
          <div className="bg-white/95 lg:bg-white backdrop-blur-md border border-white/20 lg:border-slate-200/80 rounded-2xl shadow-card p-6 sm:p-9 space-y-6">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                Iniciar sesión
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Ingresa tus credenciales para acceder a tu panel.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
              >
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label
                  htmlFor="correo"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="correo"
                    name="correo"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="nombre@privada.com"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    disabled={cargando}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border border-slate-300/90 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent transition-all duration-150 disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="password"
                    name="password"
                    type={mostrarPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    placeholder="Ingresa tu contraseña"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={cargando}
                    className="w-full pl-10 pr-11 py-2.5 bg-slate-50/70 border border-slate-300/90 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent transition-all duration-150 disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPassword((prev) => !prev)}
                    aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    {mostrarPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={cargando}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-md shadow-teal-700/20 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-cyan-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#14B8A6] transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
                >
                  {cargando ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verificando credenciales...</span>
                    </>
                  ) : (
                    <>
                      <span>Ingresar al sistema</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          <p className="text-center text-xs text-slate-300 lg:text-slate-500">
            ¿Problemas para acceder? Contacta a la administración de la privada.
          </p>
        </div>
      </div>
    </div>
  );
}
