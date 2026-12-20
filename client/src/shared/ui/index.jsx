import { useEffect, useRef, useState } from 'react';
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
      <span className="font-extrabold">First</span>
      <span className="font-extrabold text-[#C81035]">Gear</span>
    </span>
  );
}

/**
 * Scroll-reveal wrapper using IntersectionObserver.
 */
export function Reveal({ children, className = '', delayMs = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`edrive-reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Decorative diagonal crimson ribbons & floating circles over soft peach backdrop.
 */
export function DecorativeBackdrop({ className = '' }) {
  return (
    <div className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#FCE6DC] ${className}`} aria-hidden="true">
      {/* Diagonal crimson ribbons */}
      <div className="edrive-float-slow absolute -left-24 top-8 h-[520px] w-28 bg-[#C81035]" />
      <div className="edrive-float-slow absolute left-[18%] -top-24 h-72 w-24 bg-[#C81035]" style={{ animationDelay: '-3s' }} />
      <div className="edrive-float-slow absolute right-[14%] -top-28 h-[460px] w-28 bg-[#C81035]" style={{ animationDelay: '-1.5s' }} />
      <div className="edrive-float-slow absolute -right-24 bottom-12 h-[540px] w-24 bg-[#C81035]" style={{ animationDelay: '-4.5s' }} />
      <div className="edrive-float-slow absolute left-[10%] -bottom-40 h-96 w-28 bg-[#C81035]" style={{ animationDelay: '-2s' }} />
      <div className="edrive-float-slow absolute right-[24%] -bottom-44 h-96 w-24 bg-[#C81035]" style={{ animationDelay: '-5s' }} />

      {/* Floating accent circles */}
      <div className="edrive-float absolute left-[38%] -top-10 h-28 w-28 rounded-full bg-[#C81035]" />
      <div className="edrive-float absolute -right-12 top-[22%] h-32 w-32 rounded-full bg-[#C81035]" style={{ animationDelay: '-2s' }} />
      <div className="edrive-float absolute left-[32%] -bottom-12 h-28 w-28 rounded-full bg-[#C81035]" style={{ animationDelay: '-3.5s' }} />
      <div className="edrive-float absolute left-[4%] top-[68%] h-14 w-14 rounded-full bg-[#F5CBB8]" style={{ animationDelay: '-1s' }} />
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="edrive-fade-up text-2xl font-extrabold tracking-tight text-[#171717] sm:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="edrive-fade-up mt-1 text-sm text-[#666666]" style={{ animationDelay: '70ms' }}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="edrive-fade-up flex flex-wrap items-center gap-2.5" style={{ animationDelay: '120ms' }}>
          {actions}
        </div>
      )}
    </div>
  );
}

export function Card({ children, className = '', hoverLift = false, tilt = false }) {
  const cardRef = useRef(null);

  function handleMove(e) {
    if (!tilt || !cardRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    cardRef.current.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translate3d(0, -3px, 0)`;
    cardRef.current.style.boxShadow = '0 18px 40px rgba(200, 16, 53, 0.11), 0 6px 16px rgba(23, 23, 23, 0.06)';
  }

  function handleLeave() {
    if (!tilt || !cardRef.current) return;
    cardRef.current.style.transform = '';
    cardRef.current.style.boxShadow = '';
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={tilt ? handleMove : undefined}
      onMouseLeave={tilt ? handleLeave : undefined}
      className={`rounded-2xl bg-white p-5 edrive-card-shadow sm:p-6 ${
        tilt
          ? 'transition-[transform,box-shadow] duration-200 ease-out will-change-transform'
          : hoverLift
          ? 'edrive-card-3d'
          : 'transition-shadow duration-200 hover:shadow-md'
      } ${className}`}
    >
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
      className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold transition-transform duration-150 hover:scale-105 ${
        BADGE_STYLES[color] || BADGE_STYLES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

const BUTTON_STYLES = {
  primary:
    'edrive-btn-shine bg-[#C81035] text-white shadow-sm hover:bg-[#A30C2A] hover:shadow-md disabled:opacity-50',
  secondary:
    'bg-[#FCE6DC] text-[#C81035] hover:bg-[#F5CBB8] hover:shadow-sm disabled:opacity-50',
  outline:
    'border border-[#E8DAD4] bg-white text-[#171717] hover:border-[#C81035] hover:text-[#C81035] hover:shadow-sm disabled:opacity-50',
  danger:
    'bg-[#171717] text-white hover:bg-[#A30C2A] disabled:opacity-50',
  ghost:
    'text-[#666666] hover:bg-[#FCE6DC]/60 hover:text-[#171717] disabled:opacity-50',
  /* From Uiverse.io by nikk7007 - https://uiverse.io/nikk7007/nasty-wasp-56
     MIT License, Copyright (c) nikk7007 (Nikolas) */
  skew: 'uiverse-skew-btn disabled:opacity-50',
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
      className={
        variant === 'skew'
          ? `${BUTTON_STYLES.skew} ${className}`
          : `inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full font-semibold transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.96] focus:outline-none focus:ring-2 focus:ring-[#C81035]/30 focus:ring-offset-1 ${
              BUTTON_STYLES[variant] || BUTTON_STYLES.primary
            } ${sizes[size] || sizes.md} ${className}`
      }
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
    <div className="edrive-shake mb-4 flex items-start gap-2.5 rounded-2xl border border-[#F3C5CE] bg-[#FDE8EC] px-4 py-3 text-sm font-medium text-[#A30C2A]">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C81035]" />
      <span>{msg}</span>
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="edrive-fade-up rounded-2xl bg-white px-6 py-12 text-center edrive-card-shadow">
      <p className="text-base font-bold text-[#171717]">{title}</p>
      {description && <p className="mt-1.5 text-sm text-[#666666]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <div className="edrive-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/40 p-4 backdrop-blur-[2px]">
      <div className={`edrive-modal-pop max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-3xl bg-white edrive-hero-shadow`}>
        <div className="flex items-center justify-between border-b border-[#F2E9E5] px-6 py-4">
          <h2 className="text-lg font-bold text-[#171717]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full p-1.5 text-[#666666] transition hover:bg-[#FCE6DC] hover:text-[#C81035] active:scale-95"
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
