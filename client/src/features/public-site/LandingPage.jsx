import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, PhoneCall, ShieldCheck, Star } from 'lucide-react';
import { fetchPublicCourses, fetchPublicReviews, submitPublicEnquiry } from './api.js';
import { formatRupees } from '../../shared/utils/format.js';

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
                  className="mt-5 block rounded-xl border border-indigo-200 bg-indigo-50 py-2 text-center text-xs font-semibold text-indigo-700 transition hover:-translate-y-0.5 hover:bg-indigo-100 active:scale-95"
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
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {mutation.isPending ? 'Submitting...' : 'Submit Enquiry'}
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
