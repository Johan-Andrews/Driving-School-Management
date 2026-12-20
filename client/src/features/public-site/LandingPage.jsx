import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, PhoneCall, ShieldCheck, Star } from 'lucide-react';
import { fetchPublicCourses, fetchPublicReviews, submitPublicEnquiry } from './api.js';
import { formatRupees } from '../../shared/utils/format.js';

/*
 * From Uiverse.io by marcelodolza - https://uiverse.io/marcelodolza/fat-zebra-11
 * MIT License, Copyright (c) marcelodolza (Marcelo Dolza)
 *
 * From Uiverse.io by nikk7007 - https://uiverse.io/nikk7007/nasty-wasp-56
 * MIT License, Copyright (c) nikk7007 (Nikolas)
 */
function LandingUiverseStyles() {
  return (
    <style>{`
      .uiverse-nw-btn {
        --nw-color: #00A97F;
        --nw-color2: rgb(10, 25, 30);
        padding: 0.7em 1.4em;
        background-color: transparent;
        border-radius: 6px;
        border: 0.3px solid var(--nw-color);
        transition: .5s;
        position: relative;
        overflow: hidden;
        cursor: pointer;
        z-index: 1;
        font-weight: 500;
        font-size: 13px;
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
      .uiverse-nw-btn:hover::before {
        transform: skew(45deg) rotate(180deg) translate(-50%, -50%);
      }
      .uiverse-nw-btn:hover::after {
        transform: skew(45deg) translate(-50%, -50%);
      }
      .uiverse-nw-btn:hover {
        color: var(--nw-color2);
      }
      .uiverse-nw-btn:active {
        filter: brightness(.7);
        transform: scale(.98);
      }

      .uiverse-fz-btn {
        --primary: #ff5569;
        --neutral-1: #f7f8f7;
        --neutral-2: #e7e7e7;
        --radius: 14px;
        cursor: pointer;
        border-radius: var(--radius);
        text-shadow: 0 1px 1px rgba(0, 0, 0, 0.3);
        border: none;
        box-shadow: 0 0.5px 0.5px 1px rgba(255, 255, 255, 0.2),
          0 10px 20px rgba(0, 0, 0, 0.2), 0 4px 5px 0px rgba(0, 0, 0, 0.05);
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        transition: all 0.3s ease;
        min-width: 200px;
        width: 100%;
        padding: 20px;
        height: 68px;
        font-family: "Galano Grotesque", Poppins, Montserrat, sans-serif;
        font-style: normal;
        font-size: 18px;
        font-weight: 600;
        color: #171717;
        background: transparent;
      }
      .uiverse-fz-btn:hover {
        transform: scale(1.02);
        box-shadow: 0 0 1px 2px rgba(255, 255, 255, 0.3),
          0 15px 30px rgba(0, 0, 0, 0.3), 0 10px 3px -3px rgba(0, 0, 0, 0.04);
      }
      .uiverse-fz-btn:active {
        transform: scale(1);
        box-shadow: 0 0 1px 2px rgba(255, 255, 255, 0.3),
          0 10px 3px -3px rgba(0, 0, 0, 0.2);
      }
      .uiverse-fz-btn::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: var(--radius);
        border: 2.5px solid transparent;
        background: linear-gradient(var(--neutral-1), var(--neutral-2)) padding-box,
          linear-gradient(to bottom, rgba(0, 0, 0, 0.1), rgba(0, 0, 0, 0.45)) border-box;
        z-index: 0;
        transition: all 0.4s ease;
      }
      .uiverse-fz-btn:hover::after {
        transform: scale(1.02, 1.08);
        box-shadow: inset 0 -1px 3px 0 rgba(255, 255, 255, 1);
      }
      .uiverse-fz-btn::before {
        content: "";
        inset: 7px 6px 6px 6px;
        position: absolute;
        background: linear-gradient(to top, var(--neutral-1), var(--neutral-2));
        border-radius: 30px;
        filter: blur(0.5px);
        z-index: 2;
      }
      .uiverse-fz-state p {
        display: flex;
        align-items: center;
        justify-content: center;
        margin: 0;
      }
      .uiverse-fz-state .uiverse-fz-icon {
        position: absolute;
        left: 0;
        top: 0;
        bottom: 0;
        margin: auto;
        transform: scale(1.25);
        transition: all 0.3s ease;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .uiverse-fz-state .uiverse-fz-icon svg { overflow: visible; }
      .uiverse-fz-outline {
        position: absolute;
        border-radius: inherit;
        overflow: hidden;
        z-index: 1;
        opacity: 0;
        transition: opacity 0.4s ease;
        inset: -2px -3.5px;
      }
      .uiverse-fz-outline::before {
        content: "";
        position: absolute;
        inset: -100%;
        background: conic-gradient(from 180deg, transparent 60%, white 80%, transparent 100%);
        animation: uiverseFzSpin 2s linear infinite;
        animation-play-state: paused;
      }
      @keyframes uiverseFzSpin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      .uiverse-fz-btn:hover .uiverse-fz-outline { opacity: 1; }
      .uiverse-fz-btn:hover .uiverse-fz-outline::before { animation-play-state: running; }
      .uiverse-fz-state p span {
        display: block;
        opacity: 0;
        animation: uiverseFzSlideDown 0.8s ease forwards calc(var(--i) * 0.03s);
      }
      .uiverse-fz-btn:hover p span {
        opacity: 1;
        animation: uiverseFzWave 0.5s ease forwards calc(var(--i) * 0.02s);
      }
      .uiverse-fz-btn:focus p span {
        opacity: 1;
        animation: uiverseFzDisappear 0.6s ease forwards calc(var(--i) * 0.03s);
      }
      @keyframes uiverseFzWave {
        30% { opacity: 1; transform: translateY(4px) translateX(0) rotate(0); }
        50% { opacity: 1; transform: translateY(-3px) translateX(0) rotate(0); color: var(--primary); }
        100% { opacity: 1; transform: translateY(0) translateX(0) rotate(0); }
      }
      @keyframes uiverseFzSlideDown {
        0% { opacity: 0; transform: translateY(-20px) translateX(5px) rotate(-90deg); color: var(--primary); filter: blur(5px); }
        30% { opacity: 1; transform: translateY(4px) translateX(0) rotate(0); filter: blur(0); }
        50% { opacity: 1; transform: translateY(-3px) translateX(0) rotate(0); }
        100% { opacity: 1; transform: translateY(0) translateX(0) rotate(0); }
      }
      @keyframes uiverseFzDisappear {
        from { opacity: 1; }
        to { opacity: 0; transform: translateX(5px) translateY(20px); color: var(--primary); filter: blur(5px); }
      }
      .uiverse-fz-default .uiverse-fz-icon svg { animation: uiverseFzLand 0.6s ease forwards; }
      .uiverse-fz-btn:hover .uiverse-fz-default .uiverse-fz-icon { transform: rotate(45deg) scale(1.25); }
      .uiverse-fz-btn:focus .uiverse-fz-default svg { animation: uiverseFzTakeOff 0.8s linear forwards; }
      .uiverse-fz-btn:focus .uiverse-fz-default .uiverse-fz-icon { transform: rotate(0) scale(1.25); }
      @keyframes uiverseFzTakeOff {
        0% { opacity: 1; }
        60% { opacity: 1; transform: translateX(70px) rotate(45deg) scale(2); }
        100% { opacity: 0; transform: translateX(160px) rotate(45deg) scale(0); }
      }
      @keyframes uiverseFzLand {
        0% { transform: translateX(-60px) translateY(30px) rotate(-50deg) scale(2); opacity: 0; filter: blur(3px); }
        100% { transform: translateX(0) translateY(0) rotate(0); opacity: 1; filter: blur(0); }
      }
      .uiverse-fz-default .uiverse-fz-icon::before {
        content: "";
        position: absolute;
        top: 50%;
        height: 2px;
        width: 0;
        left: -5px;
        background: linear-gradient(to right, transparent, rgba(0, 0, 0, 0.5));
      }
      .uiverse-fz-btn:focus .uiverse-fz-default .uiverse-fz-icon::before { animation: uiverseFzContrail 0.8s linear forwards; }
      @keyframes uiverseFzContrail {
        0% { width: 0; opacity: 1; }
        8% { width: 15px; }
        60% { opacity: 0.7; width: 80px; }
        100% { opacity: 0; width: 160px; }
      }
      .uiverse-fz-state { padding-left: 29px; z-index: 2; display: flex; position: relative; }
      .uiverse-fz-default span:nth-child(4) { margin-right: 5px; }
      .uiverse-fz-sent { display: none; }
      .uiverse-fz-sent svg { transform: scale(1.25); margin-right: 8px; }
      .uiverse-fz-btn:focus .uiverse-fz-default { position: absolute; }
      .uiverse-fz-btn:focus .uiverse-fz-sent { display: flex; }
      .uiverse-fz-btn:focus .uiverse-fz-sent span {
        opacity: 0;
        animation: uiverseFzSlideDown 0.8s ease forwards calc(var(--i) * 0.2s);
      }
      .uiverse-fz-btn:focus .uiverse-fz-sent .uiverse-fz-icon svg {
        opacity: 0;
        animation: uiverseFzAppear 1.2s ease forwards 0.8s;
      }
      @keyframes uiverseFzAppear {
        0% { opacity: 0; transform: scale(4) rotate(-40deg); color: var(--primary); filter: blur(4px); }
        30% { opacity: 1; transform: scale(0.6); filter: blur(1px); }
        50% { opacity: 1; transform: scale(1.2); filter: blur(0); }
        100% { opacity: 1; transform: scale(1); }
      }
    `}</style>
  );
}

function LandingTiltCourseCard({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [style, setStyle] = useState({});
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
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  function onMove(e) {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const rx = (0.5 - (e.clientY - r.top) / r.height) * 14;
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 14;
    setStyle({
      transform: `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-6px)`,
    });
  }

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={() =>
        setStyle({ transform: 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)' })
      }
      style={{
        ...style,
        transitionDelay: `${visible ? delay : 0}ms`,
      }}
      className={`landing-tilt-card ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'} ${className}`}
    >
      {children}
    </div>
  );
}

export function LandingPage() {
  const { data: courses = [], isLoading: loadingCourses } = useQuery({
    queryKey: ['public', 'courses'],
    queryFn: fetchPublicCourses,
  });
  const { data: reviews = [] } = useQuery({
    queryKey: ['public', 'reviews'],
    queryFn: fetchPublicReviews,
  });

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    interestedCourseId: '',
    vehicleType: 'car',
    hasLl: false,
    pickupArea: '',
    notes: '',
  });
  const [submitted, setSubmitted] = useState(null);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY || 0);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const mutation = useMutation({
    mutationFn: submitPublicEnquiry,
    onSuccess: (data) => {
      setSubmitted(data);
      setForm({
        fullName: '',
        phone: '',
        email: '',
        interestedCourseId: '',
        vehicleType: 'car',
        hasLl: false,
        pickupArea: '',
        notes: '',
      });
    },
  });

  function handleSubmit(e) {
    e.preventDefault();
    mutation.mutate({
      ...form,
      interestedCourseId: form.interestedCourseId ? Number(form.interestedCourseId) : undefined,
      source: 'website',
    });
  }

  return (
    <div className="space-y-10">
      <LandingUiverseStyles />
      <style>{`
        @keyframes landHeroFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        @keyframes landFadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .landing-hero-enter { animation: landFadeUp 0.65s cubic-bezier(0.22,1,0.36,1) both; }
        .landing-float { animation: landHeroFloat 6s ease-in-out infinite; }
        .landing-tilt-card {
          transform-style: preserve-3d;
          transition: transform 0.22s cubic-bezier(0.22,1,0.36,1), opacity 0.55s ease, box-shadow 0.25s ease;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .landing-hero-enter, .landing-float { animation: none !important; }
          .landing-tilt-card { transition: none !important; transform: none !important; opacity: 1 !important; }
        }
      `}</style>
      {/* Hero with Parallax Orbs */}
      <section className="landing-hero-enter relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#C81035] via-indigo-700 to-sky-600 p-8 text-white shadow-xl sm:p-12">
        <div
          className="landing-float pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/15 blur-2xl"
          style={{ transform: `translate3d(0, ${Math.min(40, scrollY * 0.15)}px, 0)` }}
          aria-hidden="true"
        />
        <div
          className="landing-float pointer-events-none absolute -bottom-16 right-1/4 h-48 w-48 rounded-full bg-amber-300/20 blur-2xl"
          style={{ animationDelay: '1.8s', transform: `translate3d(0, ${Math.max(-30, -scrollY * 0.1)}px, 0)` }}
          aria-hidden="true"
        />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide backdrop-blur-sm">
            <ShieldCheck className="h-4 w-4" />
            Pune’s Trusted Dual-Control Driving School
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            From First Call to Licence in Hand.
          </h1>
          <p className="mt-3 text-base text-indigo-100 sm:text-lg">
            12 dual-control cars, 6 scooters, certified women &amp; men instructors, home pick-up,
            RTO test support, and multilingual theory practice tests.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#enquiry-form"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#C81035] shadow-md transition hover:-translate-y-0.5 hover:bg-indigo-50 active:scale-95"
            >
              Book a Call / Enquire Now
            </a>
            <a
              href="#courses"
              className="rounded-xl border border-white/30 px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/10 active:scale-95"
            >
              View Courses &amp; Fees
            </a>
          </div>
        </div>
      </section>

      {/* Courses */}
      <section id="courses">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-bold text-slate-900">Courses &amp; Fees</h2>
          <span className="text-xs text-slate-500">All course prices include 18% GST</span>
        </div>
        {loadingCourses ? (
          <div className="text-sm text-slate-500">Loading courses...</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {courses.map((c, idx) => (
              <LandingTiltCourseCard
                key={c.id}
                delay={idx * 75}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-200 hover:shadow-xl"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold uppercase text-indigo-700">
                      {c.vehicle_type}
                    </span>
                    <span className="text-xs text-slate-400">{c.code}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">{c.name}</h3>
                  <div className="mt-2 text-2xl font-extrabold text-indigo-600">
                    {formatRupees(c.price_paise)}
                  </div>
                  <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <li>
                      • {c.lessons_included ? `${c.lessons_included} lessons` : 'Per 1-hour lesson'} (
                      {c.lesson_minutes} min)
                    </li>
                    {c.includes_pickup ? <li>• Home pick-up included</li> : null}
                    {c.includes_theory ? <li>• Road signs &amp; theory classes</li> : null}
                    {c.simulator_sessions ? <li>• {c.simulator_sessions} simulator sessions</li> : null}
                    {c.includes_licence_help ? <li>• RTO licence &amp; test-day car</li> : null}
                  </ul>
                </div>
                <a
                  href="#enquiry-form"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      interestedCourseId: String(c.id),
                      vehicleType: c.vehicle_type,
                    }))
                  }
                  className="uiverse-nw-btn mt-5 w-full"
                >
                  Enquire for {c.name}
                </a>
              </LandingTiltCourseCard>
            ))}
          </div>
        )}
      </section>

      {/* Enquiry Form + Testimonials */}
      <section className="grid gap-8 lg:grid-cols-5">
        <div
          id="enquiry-form"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3"
        >
          <div className="flex items-center gap-2">
            <PhoneCall className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">Quick Enquiry — Start Learning</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Enter your details once. We’ll call you back and never ask for them again at enrollment.
          </p>

          {submitted && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                Thank you, <strong>{submitted.learner?.full_name}</strong>! Your enquiry (#
                {submitted.enquiryId}) is saved. Learner code:{' '}
                <strong>{submitted.learner?.learner_code || 'Assigned'}</strong>.
              </div>
            </div>
          )}

          {mutation.isError && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {mutation.error.message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Rohan Kulkarni"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone Number *</label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="10-digit mobile"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Course</label>
              <select
                value={form.interestedCourseId}
                onChange={(e) => setForm({ ...form, interestedCourseId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select a course...</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatRupees(c.price_paise)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Pick-up Area (Pune)</label>
              <input
                type="text"
                value={form.pickupArea}
                onChange={(e) => setForm({ ...form, pickupArea: e.target.value })}
                placeholder="Kothrud, Baner, Wakad..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                id="hasLl"
                type="checkbox"
                checked={form.hasLl}
                onChange={(e) => setForm({ ...form, hasLl: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <label htmlFor="hasLl" className="text-sm text-slate-700">
                I already have a Learner’s Licence (LL)
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Notes / Preferred Timing</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Morning 7 AM slot, prefer female instructor..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={mutation.isPending}
                className="uiverse-fz-btn disabled:opacity-50"
              >
                <div className="uiverse-fz-outline" />
                <div className="uiverse-fz-state uiverse-fz-default">
                  <div className="uiverse-fz-icon">
                    <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <g style={{ filter: 'url(#uiverse-fz-shadow)' }}>
                        <path
                          d="M14.2199 21.63C13.0399 21.63 11.3699 20.8 10.0499 16.83L9.32988 14.67L7.16988 13.95C3.20988 12.63 2.37988 10.96 2.37988 9.78001C2.37988 8.61001 3.20988 6.93001 7.16988 5.60001L15.6599 2.77001C17.7799 2.06001 19.5499 2.27001 20.6399 3.35001C21.7299 4.43001 21.9399 6.21001 21.2299 8.33001L18.3999 16.82C17.0699 20.8 15.3999 21.63 14.2199 21.63ZM7.63988 7.03001C4.85988 7.96001 3.86988 9.06001 3.86988 9.78001C3.86988 10.5 4.85988 11.6 7.63988 12.52L10.1599 13.36C10.3799 13.43 10.5599 13.61 10.6299 13.83L11.4699 16.35C12.3899 19.13 13.4999 20.12 14.2199 20.12C14.9399 20.12 16.0399 19.13 16.9699 16.35L19.7999 7.86001C20.3099 6.32001 20.2199 5.06001 19.5699 4.41001C18.9199 3.76001 17.6599 3.68001 16.1299 4.19001L7.63988 7.03001Z"
                          fill="currentColor"
                        />
                        <path
                          d="M10.11 14.4C9.92005 14.4 9.73005 14.33 9.58005 14.18C9.29005 13.89 9.29005 13.41 9.58005 13.12L13.16 9.53C13.45 9.24 13.93 9.24 14.22 9.53C14.51 9.82 14.51 10.3 14.22 10.59L10.64 14.18C10.5 14.33 10.3 14.4 10.11 14.4Z"
                          fill="currentColor"
                        />
                      </g>
                      <defs>
                        <filter id="uiverse-fz-shadow">
                          <feDropShadow dx="0" dy="1" stdDeviation="0.6" floodOpacity="0.5" />
                        </filter>
                      </defs>
                    </svg>
                  </div>
                  <p>
                    {['S', 'e', 'n', 'd', 'M', 'e', 's', 's', 'a', 'g', 'e'].map((ch, idx) => (
                      <span key={idx} style={{ '--i': idx }}>
                        {ch}
                      </span>
                    ))}
                  </p>
                </div>
                <div className="uiverse-fz-state uiverse-fz-sent">
                  <div className="uiverse-fz-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" height="1em" width="1em" strokeWidth="0.5px" stroke="black">
                      <g style={{ filter: 'url(#uiverse-fz-shadow)' }}>
                        <path
                          fill="currentColor"
                          d="M12 22.75C6.07 22.75 1.25 17.93 1.25 12C1.25 6.07 6.07 1.25 12 1.25C17.93 1.25 22.75 6.07 22.75 12C22.75 17.93 17.93 22.75 12 22.75ZM12 2.75C6.9 2.75 2.75 6.9 2.75 12C2.75 17.1 6.9 21.25 12 21.25C17.1 21.25 21.25 17.1 21.25 12C21.25 6.9 17.1 2.75 12 2.75Z"
                        />
                        <path
                          fill="currentColor"
                          d="M10.5795 15.5801C10.3795 15.5801 10.1895 15.5001 10.0495 15.3601L7.21945 12.5301C6.92945 12.2401 6.92945 11.7601 7.21945 11.4701C7.50945 11.1801 7.98945 11.1801 8.27945 11.4701L10.5795 13.7701L15.7195 8.6301C16.0095 8.3401 16.4895 8.3401 16.7795 8.6301C17.0695 8.9201 17.0695 9.4001 16.7795 9.6901L11.1095 15.3601C10.9695 15.5001 10.7795 15.5801 10.5795 15.5801Z"
                        />
                      </g>
                    </svg>
                  </div>
                  <p>
                    {['S', 'e', 'n', 't'].map((ch, idx) => (
                      <span key={idx} style={{ '--i': idx + 5 }}>
                        {ch}
                      </span>
                    ))}
                  </p>
                </div>
              </button>
            </div>
          </form>
        </div>

        {/* Public Reviews */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="text-lg font-bold text-slate-900">Learner Reviews</h2>
          <div className="mt-4 space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No public reviews yet.</p>
            ) : (
              reviews.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 transition duration-200 hover:-translate-y-1 hover:border-amber-200 hover:bg-white hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-800">{r.learner_name}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {r.rating}/5
                    </span>
                  </div>
                  {r.course_name && (
                    <div className="text-xs text-indigo-600">{r.course_name}</div>
                  )}
                  <p className="mt-1.5 text-sm text-slate-600">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
