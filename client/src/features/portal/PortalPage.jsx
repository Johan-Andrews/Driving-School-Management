import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Bell, Calendar, CreditCard, ShieldCheck, Star } from 'lucide-react';
import { apiFetch } from '../../app/api/http.js';
import { fetchUnreadCount } from '../notifications/api.js';
import { payInvoiceNow } from '../billing/api.js';
import { formatDateIST, formatRupees, formatShortDate } from '../../shared/utils/format.js';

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
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <h3 className="flex items-center gap-2 text-base font-bold text-amber-950">
        <Star className="h-5 w-5 fill-amber-500 text-amber-500" />
        Share Your Experience
      </h3>
      <div className="mt-3 space-y-3">
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              className={`rounded-lg px-3 py-1 text-sm font-bold ${
                rating >= n ? 'bg-amber-500 text-white' : 'bg-white text-slate-500'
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
          className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm"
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
          className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
        >
          {mut.isPending ? 'Submitting...' : 'Submit Review'}
        </button>
      </div>
    </div>
  );
}

export function PortalPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['portal', 'overview'],
    queryFn: () => apiFetch('/portal/overview'),
  });
  const unreadQ = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: fetchUnreadCount,
    refetchInterval: 15_000,
    staleTime: 5_000,
  });
  const unreadCount = unreadQ.data?.unreadCount ?? 0;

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
    <div className="space-y-10">
      {snapshots.map((snap) => {
        const { learner, enrollments, skills, readiness, balance, lessons, invoices, licence, pendingReviews } =
          snap;
        const activeEnr = enrollments[0];

        return (
          <div key={learner.id} className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {learner.full_name}{' '}
                  <span className="text-sm font-normal text-slate-500">({learner.learner_code})</span>
                </h1>
                <p className="text-sm text-slate-500">
                  {learner.area || 'Pune'} • {learner.phone}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to="/notifications/inbox"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#F2E9E5] bg-white px-4 py-2 text-sm font-semibold text-[#171717] shadow-sm transition hover:border-[#C81035] hover:bg-[#FCE6DC]/40"
                >
                  <Bell className="h-4 w-4 text-[#C81035]" />
                  Notifications
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-[#C81035] px-2 py-0.5 text-xs font-bold text-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>
                <Link
                  to="/theory/practice"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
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

            {/* Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-400">
                  <Calendar className="h-4 w-4 text-indigo-500" />
                  Course Progress
                </div>
                {activeEnr ? (
                  <>
                    <div className="mt-2 text-xl font-extrabold text-slate-900">
                      {activeEnr.lessons_used} / {activeEnr.lessons_included || '—'} lessons
                    </div>
                    <div className="text-xs text-slate-500">
                      {activeEnr.course_name} • {activeEnr.lessons_remaining} remaining
                    </div>
                  </>
                ) : (
                  <div className="mt-2 text-sm text-slate-500">No active enrollment</div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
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

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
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
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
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
              </div>
            </div>

            {/* Skills + Lessons */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">Driving Skills Progress</h2>
                <div className="mt-3 space-y-3">
                  {skills.length === 0 ? (
                    <p className="text-sm text-slate-500">No skill assessments yet.</p>
                  ) : (
                    skills.map((s) => (
                      <div key={s.skill_id}>
                        <div className="flex justify-between text-xs font-medium">
                          <span>{s.skill_name}</span>
                          <span className="text-indigo-700">{s.rating}/5</span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${(s.rating / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">My Lessons</h2>
                <div className="mt-3 space-y-2.5">
                  {lessons.length === 0 ? (
                    <p className="text-sm text-slate-500">No lessons scheduled yet.</p>
                  ) : (
                    lessons.map((l) => (
                      <div key={l.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">
                            {formatDateIST(l.start_at)}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold capitalize text-slate-700 shadow-sm">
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
            </div>

            {/* Invoices */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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
                      <tr key={inv.id}>
                        <td className="py-2 font-mono text-xs font-semibold">{inv.invoice_no}</td>
                        <td className="py-2">{formatShortDate(inv.issued_on)}</td>
                        <td className="py-2">{formatRupees(inv.total_paise)}</td>
                        <td className="py-2 text-emerald-700">{formatRupees(inv.paid_paise)}</td>
                        <td className="py-2 font-semibold">{formatRupees(inv.balance_paise)}</td>
                        <td className="py-2 text-right">
                          <PayNowButton invoice={inv} onPaid={() => qc.invalidateQueries({ queryKey: ['portal', 'overview'] })} />
                        </td>
                        <td className="py-2 capitalize">{inv.status.replace('_', ' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
