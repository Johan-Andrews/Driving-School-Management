import { useEffect, useRef, useState } from 'react';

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
      @media (prefers-reduced-motion: reduce) {
        .md-animate-in, .md-float-slow, .md-bar-grow, .md-shimmer-bar::after { animation: none !important; }
        .md-reveal { opacity: 1 !important; transform: none !important; transition: none !important; }
        .md-tilt-card, .md-btn-spring { transition: none !important; transform: none !important; }
      }
    `}</style>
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
