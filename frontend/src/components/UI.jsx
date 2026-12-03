import { Loader2 } from 'lucide-react';

/**
 * Clases compartidas para botones primarios con degradado teal accesible.
 */
export const PRIMARY_BTN_CLASSES =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-cyan-800 text-white text-sm font-semibold shadow-sm shadow-teal-700/20 transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none cursor-pointer';

/**
 * Encabezado uniforme de página con título Plus Jakarta Sans y subtítulo gris.
 */
export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

const KPI_TINTS = {
  teal: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200/70',
  indigo: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70',
  emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70',
  amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70',
  rose: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70',
};

/**
 * Tarjeta KPI con icono en círculo tintado y sombra en capas.
 */
export function KpiCard({ icon: Icon, tint = 'teal', label, value, subtitle, badge }) {
  const tintClass = KPI_TINTS[tint] || KPI_TINTS.teal;
  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex items-center gap-4">
      {Icon && (
        <div
          className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${tintClass}`}
        >
          <Icon className="w-5 h-5" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">
          {label}
        </p>
        <div className="flex items-baseline gap-2.5 mt-0.5 flex-wrap">
          <span className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </span>
          {badge}
        </div>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
      </div>
    </div>
  );
}

const BADGE_VARIANTS = {
  emerald: {
    container: 'bg-emerald-50 text-emerald-800 border-emerald-200/90',
    dot: 'bg-emerald-500',
  },
  teal: {
    container: 'bg-teal-50 text-teal-800 border-teal-200/90',
    dot: 'bg-teal-500',
  },
  indigo: {
    container: 'bg-indigo-50 text-indigo-800 border-indigo-200/90',
    dot: 'bg-indigo-600',
  },
  amber: {
    container: 'bg-amber-50 text-amber-800 border-amber-200/90',
    dot: 'bg-amber-500',
  },
  rose: {
    container: 'bg-rose-50 text-rose-800 border-rose-200/90',
    dot: 'bg-rose-600',
  },
  slate: {
    container: 'bg-slate-100 text-slate-700 border-slate-200/90',
    dot: 'bg-slate-500',
  },
};

/**
 * Badge discreto de estado con punto de color.
 */
export function StatusBadge({ variant = 'slate', label }) {
  const styles = BADGE_VARIANTS[variant] || BADGE_VARIANTS.slate;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${styles.container}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} />
      <span>{label}</span>
    </span>
  );
}

/**
 * Ilustración SVG minimalista reutilizable para estados vacíos.
 */
function EmptyIllustration({ Icon }) {
  return (
    <div className="relative w-24 h-20 flex items-center justify-center mb-3">
      <svg
        viewBox="0 0 120 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-24 h-20"
        aria-hidden="true"
      >
        <circle cx="60" cy="48" r="38" fill="#F1F5F9" />
        <circle cx="60" cy="48" r="28" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="4 4" />
        <path
          d="M60 18L82 27V46C82 60.5 72.6 73.2 60 78C47.4 73.2 38 60.5 38 46V27L60 18Z"
          fill="#FFFFFF"
          stroke="#14B8A6"
          strokeWidth="2"
        />
        <circle cx="94" cy="24" r="4" fill="#14B8A6" fillOpacity="0.25" />
        <circle cx="24" cy="68" r="3" fill="#4F46E5" fillOpacity="0.25" />
      </svg>
      {Icon && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Icon className="w-6 h-6 text-slate-700" />
        </div>
      )}
    </div>
  );
}

/**
 * Estado vacío con ilustración SVG simple, título y descripción.
 */
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-8 sm:p-10 text-center flex flex-col items-center justify-center">
      <EmptyIllustration Icon={Icon} />
      <h3 className="font-display text-base font-bold text-slate-900">{title}</h3>
      {description && (
        <p className="text-sm text-slate-500 mt-1.5 max-w-md leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/**
 * Skeleton para carga de tablas y tarjetas móviles.
 */
export function SkeletonTable({ rows = 5, cols = 5 }) {
  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl shadow-card overflow-hidden animate-pulse">
      <div className="hidden md:block">
        <div className="h-11 bg-slate-100/90 border-b border-slate-200/70" />
        <div className="divide-y divide-slate-100">
          {Array.from({ length: rows }).map((_, rIdx) => (
            <div key={rIdx} className="px-4 py-4 flex items-center gap-4">
              {Array.from({ length: cols }).map((__, cIdx) => (
                <div key={cIdx} className="h-4 bg-slate-200/70 rounded-lg flex-1" />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="md:hidden divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="p-4 space-y-2.5">
            <div className="h-4 bg-slate-200/80 rounded-lg w-1/2" />
            <div className="h-3 bg-slate-200/60 rounded-lg w-3/4" />
            <div className="h-3 bg-slate-200/60 rounded-lg w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton para grids de tarjetas.
 */
export function SkeletonCards({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white border border-slate-200/80 rounded-2xl shadow-card p-5 space-y-3.5"
        >
          <div className="flex justify-between items-start">
            <div className="space-y-2 w-2/3">
              <div className="h-4 bg-slate-200 rounded-lg w-3/4" />
              <div className="h-3 bg-slate-100 rounded-lg w-1/2" />
            </div>
            <div className="h-5 bg-slate-200 rounded-full w-20" />
          </div>
          <div className="h-20 bg-slate-100 rounded-xl" />
          <div className="h-10 bg-slate-200 rounded-xl" />
        </div>
      ))}
    </div>
  );
}

/**
 * Spinner reutilizable para botones.
 */
export function ButtonSpinner({ className = 'w-4 h-4' }) {
  return <Loader2 className={`animate-spin ${className}`} />;
}
