import { useEffect, useRef, useState } from 'react';

/*
 * From Uiverse.io by nikk7007 - https://uiverse.io/nikk7007/nasty-wasp-56
 * MIT License, Copyright (c) nikk7007 (Nikolas)
 *
 * From Uiverse.io by zanina-yassine - https://uiverse.io/zanina-yassine/perfect-penguin-77
 * MIT License, Copyright (c) zanina-yassine (Yassine Zanina)
 */
export function MemberDMotionStyles() {
  return (
    <style>{`
      @keyframes mdFadeUp {
        from { opacity: 0; transform: translateY(22px) scale(0.985); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes mdFloatSlow {
        0%, 100% { transform: translateY(0px) rotate(0deg); }
        50% { transform: translateY(-8px) rotate(1.5deg); }
      }
      @keyframes mdShimmer {
        0% { transform: translateX(-100%); }
        100% { transform: translateX(200%); }
      }
      @keyframes mdPulseRing {
        0%, 100% { box-shadow: 0 0 0 0 rgba(200, 16, 53, 0.25); }
        50% { box-shadow: 0 0 0 8px rgba(200, 16, 53, 0); }
      }
      @keyframes mdBarGrow {
        from { transform: scaleX(0); }
        to { transform: scaleX(1); }
      }
      .md-animate-in {
        animation: mdFadeUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      .md-float-slow {
        animation: mdFloatSlow 5.5s ease-in-out infinite;
      }
      .md-bar-grow {
        transform-origin: left center;
        animation: mdBarGrow 0.85s cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      .md-shimmer-bar {
        position: relative;
        overflow: hidden;
      }
      .md-shimmer-bar::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent);
        animation: mdShimmer 2.4s ease-in-out infinite;
      }
      .md-tilt-card {
        transform-style: preserve-3d;
        transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.28s ease;
        will-change: transform;
      }
      .md-reveal {
        opacity: 0;
        transform: translateY(24px) scale(0.98);
        transition: opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1), transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .md-reveal.is-visible {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
      .md-btn-spring {
        transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease, background-color 0.2s ease;
      }
      .md-btn-spring:hover:not(:disabled) {
        transform: translateY(-2px);
      }
      .md-btn-spring:active:not(:disabled) {
        transform: translateY(0) scale(0.97);
      }
      @keyframes jitterCloverSpin {
        0%, 15% { transform: rotate(45deg) scale(1); }
        30% { transform: rotate(398deg) scale(0.9); }
        42%, 55% { transform: rotate(360deg) scale(1); }
        70% { transform: rotate(6deg) scale(0.9); }
        82%, 100% { transform: rotate(45deg) scale(1); }
      }
      @keyframes jitterToolbarDrop {
        0% { opacity: 0; transform: translateY(-48px) scale(0.75); }
        65% { opacity: 1; transform: translateY(6px) scale(1.03); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      .jitter-clover {
        animation: jitterCloverSpin 6s cubic-bezier(0.25, 1, 0.25, 1) infinite;
      }
      .jitter-toolbar {
        animation: jitterToolbarDrop 0.75s cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      .uiverse-nw-btn {
        --nw-color: #00A97F;
        --nw-color2: rgb(10, 25, 30);
        padding: 0.55em 1.15em;
        background-color: transparent;
        border-radius: 6px;
        border: 0.3px solid var(--nw-color);
        transition: .5s;
        position: relative;
        overflow: hidden;
        cursor: pointer;
        z-index: 1;
        font-weight: 500;
        font-size: 12px;
        font-family: 'Roboto', 'Segoe UI', sans-serif;
        text-transform: uppercase;
        color: var(--nw-color);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
      }
      .uiverse-nw-btn::after, .uiverse-nw-btn::before {
        content: '';
        display: block;
        height: 100%;
        width: 100%;
        transform: skew(90deg) translate(-50%, -50%);
        position: absolute;
        inset: 50%;
        left: 25%;
        z-index: -1;
        transition: .5s ease-out;
        background-color: var(--nw-color);
      }
      .uiverse-nw-btn::before {
        top: -50%;
        left: -25%;
        transform: skew(90deg) rotate(180deg) translate(-50%, -50%);
      }
      .uiverse-nw-btn:hover::before { transform: skew(45deg) rotate(180deg) translate(-50%, -50%); }
      .uiverse-nw-btn:hover::after { transform: skew(45deg) translate(-50%, -50%); }
      .uiverse-nw-btn:hover { color: var(--nw-color2); }
      .uiverse-nw-btn:active { filter: brightness(.7); transform: scale(.98); }

      .uiverse-pp-btn {
        min-width: 120px;
        position: relative;
        cursor: pointer;
        padding: 10px 17px;
        border: 0;
        border-radius: 7px;
        box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1);
        background: radial-gradient(ellipse at bottom, rgba(71, 81, 92, 1) 0%, rgba(11, 21, 30, 1) 45%);
        color: rgba(255, 255, 255, 0.66);
        font-size: 12px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        transition: all 1s cubic-bezier(0.15, 0.83, 0.66, 1);
      }
      .uiverse-pp-btn::before {
        content: "";
        width: 70%;
        height: 1px;
        position: absolute;
        bottom: 0;
        left: 15%;
        background: linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,1) 50%, rgba(255,255,255,0) 100%);
        opacity: 0.2;
        transition: all 1s cubic-bezier(0.15, 0.83, 0.66, 1);
      }
      .uiverse-pp-btn:hover:not(:disabled) {
        color: rgba(255, 255, 255, 1);
        transform: scale(1.1) translateY(-3px);
      }
      .uiverse-pp-btn:hover:not(:disabled)::before { opacity: 1; }
      @media (prefers-reduced-motion: reduce) {
        .md-animate-in, .md-float-slow, .md-bar-grow, .md-shimmer-bar::after, .jitter-clover, .jitter-toolbar { animation: none !important; }
        .md-reveal { opacity: 1 !important; transform: none !important; transition: none !important; }
        .md-tilt-card, .md-btn-spring, .uiverse-nw-btn, .uiverse-pp-btn { transition: none !important; transform: none !important; }
      }
    `}</style>
  );
}

/**
 * Interactive pill search bar faithful to the Jitter Search.json animation:
 * expands from a circular magnifier button into a full search pill on hover/focus/input.
 */
export function JitterSearchBar({ value, onChange, placeholder = 'Search something...', inputRef: externalRef }) {
  const internalRef = useRef(null);
  const inputRef = externalRef || internalRef;
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const expanded = focused || hovered || Boolean(value);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => inputRef.current?.focus()}
      className={`group relative flex h-11 cursor-text items-center overflow-hidden rounded-full border bg-white shadow-sm transition-all duration-500 ease-[cubic-bezier(0.25,1,0.25,1)] ${
        expanded
          ? 'w-full border-[#C81035]/40 pl-3.5 pr-4 shadow-md ring-2 ring-[#C81035]/10 sm:w-72'
          : 'w-11 border-slate-200 px-2.5 hover:border-[#C81035]/40 hover:shadow-md'
      }`}
    >
      <svg
        viewBox="0 0 30 30"
        className={`h-5 w-5 shrink-0 transition-transform duration-300 ${
          expanded ? 'scale-100 text-[#C81035]' : 'scale-95 text-slate-400 group-hover:scale-110 group-hover:text-[#C81035]'
        }`}
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M19.38 17.5h-.99l-.35-.34A7.94 7.94 0 0 0 20 11.88a8.12 8.12 0 1 0-8.12 8.12 7.94 7.94 0 0 0 5.28-1.96l.34.35v.99l6.25 6.23 1.86-1.86-6.23-6.25Zm-7.5 0a5.63 5.63 0 1 1 0-11.25 5.63 5.63 0 0 1 0 11.25Z" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`ml-2.5 w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none transition-opacity duration-300 ${
          expanded ? 'opacity-100' : 'pointer-events-none w-0 opacity-0'
        }`}
      />
    </div>
  );
}

/**
 * Floating vertical toolbar faithful to the Jitter Scene.json animation:
 * soft #E9E9E9 pill with circular action buttons and the animated #73C189 4-petal clover.
 */
export function JitterVerticalToolbar({ onSearchClick, onTopClick, onFinancialsClick, onFleetClick }) {
  return (
    <aside
      aria-label="Quick Dashboard Toolbar"
      className="jitter-toolbar fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-center gap-3 rounded-full bg-[#E9E9E9]/90 p-2.5 shadow-[0_18px_40px_rgba(0,0,0,0.12)] ring-1 ring-black/5 backdrop-blur-md xl:flex"
    >
      <button
        type="button"
        onClick={onTopClick}
        title="Back to Top"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#121212] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:scale-110 hover:bg-[#FCE6DC] hover:text-[#C81035] active:scale-95"
      >
        <svg viewBox="0 0 26 28" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 13v7a5 5 0 0 0 5 5h12a5 5 0 0 0 5-5v-7l-2.5-4.3L14.3 2.5a2 2 0 0 0-2.6 0L4.5 8.7 2 13Z" />
        </svg>
      </button>
      <button
        type="button"
        onClick={onFinancialsClick}
        title="Financials & Courses"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#121212] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:scale-110 hover:bg-[#FCE6DC] hover:text-[#C81035] active:scale-95"
      >
        <svg viewBox="0 0 30 30" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.3">
          <circle cx="15" cy="15" r="10.5" />
        </svg>
      </button>
      <button
        type="button"
        onClick={onSearchClick || onFleetClick}
        title="Search Dashboard"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#121212] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:scale-110 hover:bg-[#FCE6DC] hover:text-[#C81035] active:scale-95"
      >
        <svg viewBox="0 0 24 28" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 12.5H9" />
          <path d="M21.5 12.5C21.5 18 11.5 26 11.5 26S1.5 18 1.5 12.5a10 10 0 1 1 20 0Z" />
        </svg>
      </button>
      <button
        type="button"
        onClick={onFleetClick || onTopClick}
        title="Fleet & Instructor Metrics"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:scale-110 active:scale-95"
      >
        <svg viewBox="0 0 40 40" className="jitter-clover h-6 w-6 text-[#73C189]" fill="none" stroke="currentColor" strokeWidth="3.5">
          <circle cx="13" cy="13" r="5" />
          <circle cx="27" cy="13" r="5" />
          <circle cx="13" cy="27" r="5" />
          <circle cx="27" cy="27" r="5" />
        </svg>
      </button>
    </aside>
  );
}

export function ScrollProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-1 bg-transparent" aria-hidden="true">
      <div
        className="h-full origin-left bg-gradient-to-r from-[#C81035] via-amber-500 to-indigo-600 transition-transform duration-100"
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
}

export function ScrollReveal({ children, delay = 0, className = '' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`md-reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export function Tilt3DCard({ children, className = '', maxTilt = 7 }) {
  const ref = useRef(null);
  const [style, setStyle] = useState({});
  const [glow, setGlow] = useState({ x: 50, y: 50, opacity: 0 });

  function handleMove(e) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;
    setStyle({
      transform: `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px) scale(1.01)`,
    });
    setGlow({ x: px * 100, y: py * 100, opacity: 1 });
  }

  function handleLeave() {
    setStyle({ transform: 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px) scale(1)' });
    setGlow((g) => ({ ...g, opacity: 0 }));
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={style}
      className={`md-tilt-card relative overflow-hidden ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: glow.opacity,
          background: `radial-gradient(280px circle at ${glow.x}% ${glow.y}%, rgba(200,16,53,0.09), transparent 70%)`,
        }}
        aria-hidden="true"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function CountUpNumber({ value = 0, duration = 700, format = (v) => String(v) }) {
  const [display, setDisplay] = useState(0);
  const target = Number(value) || 0;

  useEffect(() => {
    let raf;
    const start = performance.now();
    const from = 0;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (target - from) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return <>{format(display)}</>;
}
