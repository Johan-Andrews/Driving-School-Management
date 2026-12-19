import { AlertCircle, Loader2, X } from 'lucide-react';
export { DataTable } from './DataTable.jsx';
export { PieChart } from './PieChart.jsx';

export function EDriveLogo({ size = 'md', className = '' }) {
  const sizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-xl',
  };
  return (
    <span className={`inline-flex items-center tracking-tight text-[#171717] ${sizes[size] || sizes.md} ${className}`}>
      <span className="font-extrabold">E</span>
      <span className="mx-0.5 font-extrabold text-[#C81035]">-</span>
      <span className="font-medium">Drive</span>
    </span>
  );
}

/**
 * Decorative diagonal crimson ribbons & circles over soft peach backdrop,
 * matching the E-Drive reference image.
 */
export function DecorativeBackdrop({ className = '' }) {
  return (
    <div className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#FCE6DC] ${className}`} aria-hidden="true">
      {/* Diagonal crimson ribbons */}
      <div className="absolute -left-24 top-8 h-[520px] w-28 rotate-[35deg] bg-[#C81035]" />
      <div className="absolute left-[18%] -top-24 h-72 w-24 rotate-[35deg] bg-[#C81035]" />
      <div className="absolute right-[14%] -top-28 h-[460px] w-28 rotate-[35deg] bg-[#C81035]" />
      <div className="absolute -right-24 bottom-12 h-[540px] w-24 rotate-[35deg] bg-[#C81035]" />
      <div className="absolute left-[10%] -bottom-40 h-96 w-28 rotate-[35deg] bg-[#C81035]" />
      <div className="absolute right-[24%] -bottom-44 h-96 w-24 rotate-[35deg] bg-[#C81035]" />

      {/* Accent circles */}
      <div className="absolute left-[38%] -top-10 h-28 w-28 rounded-full bg-[#C81035]" />
      <div className="absolute -right-12 top-[22%] h-32 w-32 rounded-full bg-[#C81035]" />
      <div className="absolute left-[32%] -bottom-12 h-28 w-28 rounded-full bg-[#C81035]" />
      <div className="absolute left-[4%] top-[68%] h-14 w-14 rounded-full bg-[#F5CBB8]" />
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#171717] sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#666666]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = '' }) {
  return (
    <div className={`rounded-2xl bg-white p-5 edrive-card-shadow sm:p-6 ${className}`}>
      {children}
    </div>
  );
}

const BADGE_STYLES = {
  slate: 'bg-[#F3EFED] text-[#555555]',
  neutral: 'bg-[#F3EFED] text-[#555555]',
  indigo: 'bg-[#FDE8EC] text-[#C81035]',
  crimson: 'bg-[#FDE8EC] text-[#C81035]',
  peach: 'bg-[#FCE6DC] text-[#A30C2A]',
  emerald: 'bg-[#E9F7EF] text-[#1D6F42]',
  amber: 'bg-[#FCE6DC] text-[#9A3412]',
  red: 'bg-[#FDE8EC] text-[#A30C2A]',
  sky: 'bg-[#FCE6DC] text-[#C81035]',
  purple: 'bg-[#FDE8EC] text-[#A30C2A]',
};

export function Badge({ children, color = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold ${
        BADGE_STYLES[color] || BADGE_STYLES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

const BUTTON_STYLES = {
  primary:
    'bg-[#C81035] text-white shadow-sm hover:bg-[#A30C2A] hover:shadow-md disabled:opacity-50',
  secondary:
    'bg-[#FCE6DC] text-[#C81035] hover:bg-[#F5CBB8] disabled:opacity-50',
  outline:
    'border border-[#E8DAD4] bg-white text-[#171717] hover:border-[#C81035] hover:text-[#C81035] disabled:opacity-50',
  danger:
    'bg-[#171717] text-white hover:bg-[#A30C2A] disabled:opacity-50',
  ghost:
    'text-[#666666] hover:bg-[#FCE6DC]/60 hover:text-[#171717] disabled:opacity-50',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3 text-sm',
  };
  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full font-semibold transition duration-150 focus:outline-none focus:ring-2 focus:ring-[#C81035]/30 focus:ring-offset-1 ${
        BUTTON_STYLES[variant] || BUTTON_STYLES.primary
      } ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({ label, error, hint, required, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-[#171717]">
        {label} {required && <span className="text-[#C81035]">*</span>}
      </span>
      <div className="mt-1.5">{children}</div>
      {hint && !error && <p className="mt-1 text-xs text-[#666666]">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-[#C81035]">{error}</p>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-xl border border-[#E6DCD7] bg-white px-3.5 py-2.5 text-sm text-[#171717] placeholder:text-[#999999] transition focus:border-[#C81035] focus:outline-none focus:ring-2 focus:ring-[#C81035]/15';

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-[#666666]">
      <Loader2 className="h-4 w-4 animate-spin text-[#C81035]" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBanner({ error }) {
  if (!error) return null;
  const msg = typeof error === 'string' ? error : error.message || 'Something went wrong';
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[#F3C5CE] bg-[#FDE8EC] px-4 py-3 text-sm font-medium text-[#A30C2A]">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C81035]" />
      <span>{msg}</span>
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="rounded-2xl bg-white px-6 py-12 text-center edrive-card-shadow">
      <p className="text-base font-bold text-[#171717]">{title}</p>
      {description && <p className="mt-1.5 text-sm text-[#666666]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/40 p-4 backdrop-blur-[2px]">
      <div className={`max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-3xl bg-white edrive-hero-shadow`}>
        <div className="flex items-center justify-between border-b border-[#F2E9E5] px-6 py-4">
          <h2 className="text-lg font-bold text-[#171717]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#666666] transition hover:bg-[#FCE6DC] hover:text-[#C81035]"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
