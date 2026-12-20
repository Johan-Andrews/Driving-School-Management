import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Calendar, CreditCard, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { apiFetch } from '../../app/api/http.js';
import { payInvoiceNow } from '../billing/api.js';
import { formatDateIST, formatRupees, formatShortDate } from '../../shared/utils/format.js';

function PortalMotionStyles() {
  return (
    <style>{`
      @keyframes portalFadeUp {
        from { opacity: 0; transform: translateY(20px) scale(0.985); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes portalOrbFloat {
        0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
        50% { transform: translate3d(10px, -12px, 0) scale(1.06); }
      }
      @keyframes portalShimmer {
        0% { transform: translateX(-100%); }
        100% { transform: translateX(200%); }
      }
      @keyframes portalBarFill {
        from { transform: scaleX(0); }
        to { transform: scaleX(1); }
      }
      .portal-enter { animation: portalFadeUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) both; }
      .portal-orb { animation: portalOrbFloat 6s ease-in-out infinite; }
      .portal-bar {
        transform-origin: left center;
        animation: portalBarFill 0.85s cubic-bezier(0.22, 1, 0.36, 1) both;
        position: relative;
        overflow: hidden;
      }
      .portal-bar::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent);
        animation: portalShimmer 2.5s ease-in-out infinite;
      }
      .portal-tilt {
        transform-style: preserve-3d;
        transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease;
        will-change: transform;
      }
      .portal-reveal {
        opacity: 0;
        transform: translateY(22px);
        transition: opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1), transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .portal-reveal.is-visible { opacity: 1; transform: translateY(0); }
      @media (prefers-reduced-motion: reduce) {
        .portal-enter, .portal-orb, .portal-bar, .portal-bar::after { animation: none !important; }
        .portal-reveal { opacity: 1 !important; transform: none !important; transition: none !important; }
        .portal-tilt { transition: none !important; transform: none !important; }
      }
    `}</style>
  );
}

function PortalScrollReveal({ children, delay = 0, className = '' }) {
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
      { threshold: 0.08 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={`portal-reveal ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </div>
  );
}

function PortalTiltCard({ children, className = '' }) {
  const ref = useRef(null);
  const [transform, setTransform] = useState('');
  function onMove(e) {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const rx = (0.5 - (e.clientY - r.top) / r.height) * 12;
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 12;
    setTransform(`perspective(850px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`);
  }
  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={() => setTransform('perspective(850px) rotateX(0deg) rotateY(0deg) translateY(0px)')}
      style={transform ? { transform } : undefined}
      className={`portal-tilt ${className}`}
    >
      {children}
    </div>
  );
}

function ProgressRing({ pct = 0, color = '#C81035', label }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  return (
    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 60 60">
        <circle cx="30" cy="30" r={r} fill="none" stroke="#F1E8E4" strokeWidth="5" />
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span className="absolute text-xs font-extrabold text-slate-900">{label ?? `${Math.round(clamped)}%`}</span>
    </div>
  );
}

function PayNowButton({ invoice, onPaid }) {
  const payment = useMutation({
    mutationFn: () => payInvoiceNow(invoice.id, {
      amountPaise: invoice.balance_paise,
      referenceNo: 'UPI-DEMO',
      notes: 'Paid from learner portal',
    }),
    onSuccess: onPaid,
  });

  if (!invoice.balance_paise || invoice.balance_paise <= 0) return null;

  return (
    <button
      type="button"
      onClick={() => payment.mutate()}
      disabled={payment.isPending}
      className="rounded-xl bg-[#C81035] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#A30C2A] disabled:opacity-50"
    >
      {payment.isPending ? 'Processing...' : 'Pay now'}
    </button>
  );
}

function PendingReviewCard({ review, onSubmitted }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [offerAccepted, setOfferAccepted] = useState(false);

  const mut = useMutation({
    mutationFn: () =>
      apiFetch(`/reviews/${review.id}/submit`, {
        method: 'POST',
        body: { rating, comment, isPublic: true, offerAccepted },
      }),
    onSuccess: onSubmitted,
  });

  return (
    <PortalTiltCard className="portal-enter rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-5 shadow-sm">
      <h3 className="flex items-center gap-2 text-base font-bold text-amber-950">
        <Star className="h-5 w-5 animate-pulse fill-amber-500 text-amber-500" />
        Share Your Experience
      </h3>
      <div className="mt-3 space-y-3">
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              className={`rounded-lg px-3 py-1 text-sm font-bold transition duration-200 hover:-translate-y-0.5 active:scale-95 ${
                rating >= n ? 'scale-105 bg-amber-500 text-white shadow-sm' : 'bg-white text-slate-500 hover:bg-amber-100'
              }`}
            >
              {n} ★
            </button>
          ))}
        </div>
        <textarea
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="How were your lessons and instructor?"
          className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm transition focus:border-amber-500 focus:outline-none"
        />
        {review.offered_course_name && (
          <label className="flex items-center gap-2 text-sm text-amber-950">
            <input
              type="checkbox"
              checked={offerAccepted}
              onChange={(e) => setOfferAccepted(e.target.checked)}
            />
            I’m interested in the next course: <strong>{review.offered_course_name}</strong>
          </label>
        )}
        <button
          type="button"
          onClick={() => mut.mutate()}
          disabled={mut.isPending}
          className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-amber-700 active:scale-95"
        >
          {mut.isPending ? 'Submitting...' : 'Submit Review'}
        </button>
      </div>
    </PortalTiltCard>
  );
}

export function PortalPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['portal', 'overview'],
    queryFn: () => apiFetch('/portal/overview'),
  });

  if (isLoading) return <div className="text-sm text-slate-500">Loading your portal...</div>;
  const snapshots = data?.learners || [];
  if (snapshots.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        No learner profile is linked to your account yet.
      </div>
    );
  }

  return (
    <div className="portal-enter space-y-10">
      <PortalMotionStyles />
      {snapshots.map((snap) => {
        const { learner, enrollments, skills, readiness, balance, lessons, invoices, licence, pendingReviews } =
          snap;
        const activeEnr = enrollments[0];
        const coursePct =
          activeEnr && activeEnr.lessons_included
            ? Math.round((activeEnr.lessons_used / activeEnr.lessons_included) * 100)
            : 0;

        return (
          <div key={learner.id} className="space-y-6">
            {/* Animated Hero Header */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#171717] via-[#2b1019] to-[#C81035] p-6 text-white shadow-lg">
              <div className="portal-orb pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-xl" />
              <div className="portal-orb pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-[#FCE6DC]/15 blur-lg" style={{ animationDelay: '1.5s' }} />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                    <Sparkles className="h-3.5 w-3.5" /> Learner Portal
                  </span>
                  <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                    {learner.full_name}{' '}
                    <span className="text-sm font-medium text-white/75">({learner.learner_code})</span>
                  </h1>
                  <p className="mt-0.5 text-sm text-white/80">
                    {learner.area || 'Pune'} • {learner.phone}
                  </p>
                </div>
                <Link
                  to="/theory/practice"
                  className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#C81035] shadow-md transition hover:-translate-y-0.5 hover:bg-[#FCE6DC] active:scale-95"
                >
                  Take Theory Practice Test
                </Link>
              </div>
            </div>

            {pendingReviews.map((pr) => (
              <PendingReviewCard
                key={pr.id}
                review={pr}
                onSubmitted={() => qc.invalidateQueries({ queryKey: ['portal', 'overview'] })}
              />
            ))}

            {/* 3D Tilt Summary Cards with SVG Rings */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <PortalScrollReveal delay={0}>
                <PortalTiltCard className="h-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-xl">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-400">
                        <Calendar className="h-4 w-4 text-indigo-500" />
                        Course Progress
                      </div>
                      {activeEnr ? (
                        <>
                          <div className="mt-2 text-xl font-extrabold text-slate-900">
                            {activeEnr.lessons_used} / {activeEnr.lessons_included || '—'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {activeEnr.course_name} • {activeEnr.lessons_remaining} left
                          </div>
                        </>
                      ) : (
                        <div className="mt-2 text-sm text-slate-500">No active enrollment</div>
                      )}
                    </div>
                    {activeEnr && <ProgressRing pct={coursePct} color="#4F46E5" />}
                  </div>
                </PortalTiltCard>
              </PortalScrollReveal>

              <PortalScrollReveal delay={80}>
                <PortalTiltCard className="h-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-xl">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-400">
                        <Award className="h-4 w-4 text-emerald-500" />
                        Theory Readiness
                      </div>
                      <div className="mt-2 text-xl font-extrabold text-slate-900">
                        {readiness.avg_score_pct || 0}% avg
                      </div>
                      <div className="text-xs text-slate-500">
                        {readiness.is_ready ? 'Ready for RTO LL Test' : `${readiness.attempts_considered || 0}/3 attempts`}
                      </div>
                    </div>
                    <ProgressRing pct={readiness.avg_score_pct || 0} color="#10B981" />
                  </div>
                </PortalTiltCard>
              </PortalScrollReveal>

              <PortalScrollReveal delay={160}>
                <PortalTiltCard className="h-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-xl">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-400">
                    <ShieldCheck className="h-4 w-4 text-sky-500" />
                    Licence Status
                  </div>
                  {licence ? (
                    <>
                      <div className="mt-2 text-lg font-bold capitalize text-slate-900">
                        {licence.stage.replaceAll('_', ' ')}
                      </div>
                      <div className="text-xs text-slate-500">
                        {licence.ll_expires_on
                          ? `LL expires ${formatShortDate(licence.ll_expires_on)}`
                          : licence.rto_office}
                      </div>
                    </>
                  ) : (
                    <div className="mt-2 text-sm text-slate-500">Not started</div>
                  )}
                </PortalTiltCard>
              </PortalScrollReveal>

              <PortalScrollReveal delay={240}>
                <PortalTiltCard className="h-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-xl">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-400">
                    <CreditCard className="h-4 w-4 text-amber-500" />
                    Balance Due
                  </div>
                  <div className="mt-2 text-xl font-extrabold text-slate-900">
                    {formatRupees(balance.outstanding_paise)}
                  </div>
                  <div className="text-xs text-slate-500">
                    {balance.outstanding_paise > 0 ? 'Pending payment' : 'All paid'}
                  </div>
                </PortalTiltCard>
              </PortalScrollReveal>
            </div>

            {/* Skills + Lessons */}
            <div className="grid gap-6 lg:grid-cols-2">
              <PortalScrollReveal delay={80}>
                <div className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
                  <h2 className="text-base font-bold text-slate-900">Driving Skills Progress</h2>
                  <div className="mt-3 space-y-3">
                    {skills.length === 0 ? (
                      <p className="text-sm text-slate-500">No skill assessments yet.</p>
                    ) : (
                      skills.map((s, idx) => (
                        <div key={s.skill_id} className="group">
                          <div className="flex justify-between text-xs font-medium">
                            <span className="transition group-hover:text-indigo-700">{s.skill_name}</span>
                            <span className="font-bold text-indigo-700">{s.rating}/5</span>
                          </div>
                          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="portal-bar h-full rounded-full bg-gradient-to-r from-[#C81035] to-indigo-600"
                              style={{ width: `${(s.rating / 5) * 100}%`, animationDelay: `${idx * 70}ms` }}
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </PortalScrollReveal>

              <PortalScrollReveal delay={160}>
                <div className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
                  <h2 className="text-base font-bold text-slate-900">My Lessons</h2>
                  <div className="mt-3 space-y-2.5">
                    {lessons.length === 0 ? (
                      <p className="text-sm text-slate-500">No lessons scheduled yet.</p>
                    ) : (
                      lessons.map((l) => (
                        <div
                          key={l.id}
                          className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm transition duration-200 hover:translate-x-1 hover:border-indigo-200 hover:bg-white hover:shadow-sm"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-900">
                              {formatDateIST(l.start_at)}
                            </span>
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700 shadow-sm">
                              {l.status.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {l.instructor_name || 'TBA'} • {l.fleet_no || 'TBA'}
                          </div>
                          {l.note_summary && (
                            <div className="mt-1.5 text-xs text-slate-700">
                              <strong>Feedback:</strong> {l.note_summary}
                              {l.homework ? ` • Homework: ${l.homework}` : ''}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </PortalScrollReveal>
            </div>

            {/* Invoices */}
            <PortalScrollReveal delay={120}>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
                <h2 className="text-base font-bold text-slate-900">Bills &amp; Payments</h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-slate-400">
                      <tr>
                        <th className="py-2">Invoice #</th>
                        <th className="py-2">Issued</th>
                        <th className="py-2">Total</th>
                        <th className="py-2">Paid</th>
                        <th className="py-2">Balance</th>
                        <th className="py-2">Status</th>
                        <th className="py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoices.map((inv) => (
                        <tr key={inv.id} className="transition hover:bg-slate-50">
                          <td className="py-2 font-mono text-xs font-semibold">{inv.invoice_no}</td>
                          <td className="py-2">{formatShortDate(inv.issued_on)}</td>
                          <td className="py-2">{formatRupees(inv.total_paise)}</td>
                          <td className="py-2 text-emerald-700">{formatRupees(inv.paid_paise)}</td>
                          <td className="py-2 font-semibold">{formatRupees(inv.balance_paise)}</td>
                          <td className="py-2 capitalize">{inv.status.replace('_', ' ')}</td>
                          <td className="py-2 text-right">
                            <PayNowButton invoice={inv} onPaid={() => qc.invalidateQueries({ queryKey: ['portal', 'overview'] })} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </PortalScrollReveal>
          </div>
        );
      })}
    </div>
  );
}
