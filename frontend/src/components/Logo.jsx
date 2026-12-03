import { useId } from 'react';

const SIZE_MAP = {
  sm: 32,
  md: 40,
  lg: 48,
};

/**
 * Logo geométrico de PrivadaPass en SVG.
 * @param {'completo' | 'icono'} variant - Muestra icono + texto o solo icono
 * @param {number | 'sm' | 'md' | 'lg'} size - Tamaño del icono en px o preset
 * @param {'claro' | 'oscuro'} tema - 'oscuro' para fondo navy (texto blanco), 'claro' para fondo claro (texto slate-900)
 */
export default function Logo({
  variant = 'completo',
  size = 38,
  tema = 'oscuro',
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `pp-shield-grad-${uid}`;
  const iconSize = typeof size === 'number' ? size : SIZE_MAP[size] || 38;
  const textColor = tema === 'claro' ? 'text-slate-900' : 'text-white';
  const textSizeClass =
    iconSize >= 44
      ? 'text-xl'
      : iconSize <= 32
        ? 'text-base'
        : 'text-lg';

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-sm"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#14B8A6" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>

        {/* Escudo geométrico */}
        <path
          d="M24 3.5L41 10.5V22.5C41 33.2 33.6 41.6 24 44.5C14.4 41.6 7 33.2 7 22.5V10.5L24 3.5Z"
          fill={`url(#${gradId})`}
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />

        {/* Arco del candado */}
        <path
          d="M19.5 19V16.5C19.5 14.0147 21.5147 12 24 12C26.4853 12 28.5 14.0147 28.5 16.5V19"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Cuerpo del candado */}
        <rect
          x="16.5"
          y="18.5"
          width="15"
          height="11"
          rx="2.5"
          fill="#FFFFFF"
        />

        {/* Detalle de cerradura */}
        <circle cx="24" cy="23.2" r="1.4" fill="#0B1220" />
        <rect x="23.25" y="24" width="1.5" height="2.6" rx="0.75" fill="#0B1220" />

        {/* Patrón de módulos QR en la parte inferior del escudo */}
        <rect x="17" y="32" width="3" height="3" rx="0.7" fill="#FFFFFF" fillOpacity="0.95" />
        <rect x="21.5" y="32" width="2.5" height="2.5" rx="0.6" fill="#FFFFFF" fillOpacity="0.85" />
        <rect x="25.5" y="32" width="2.5" height="2.5" rx="0.6" fill="#FFFFFF" fillOpacity="0.95" />
        <rect x="29" y="32" width="2" height="2" rx="0.5" fill="#FFFFFF" fillOpacity="0.8" />
        <rect x="19.5" y="36" width="2.5" height="2.5" rx="0.6" fill="#FFFFFF" fillOpacity="0.85" />
        <rect x="23.5" y="36.2" width="3" height="2.6" rx="0.6" fill="#FFFFFF" fillOpacity="0.95" />
        <rect x="27.5" y="35.5" width="2.2" height="2.2" rx="0.5" fill="#FFFFFF" fillOpacity="0.8" />
      </svg>

      {variant === 'completo' && (
        <span
          className={`font-display font-bold tracking-tight leading-none ${textSizeClass} ${textColor}`}
        >
          PrivadaPass
        </span>
      )}
    </div>
  );
}
