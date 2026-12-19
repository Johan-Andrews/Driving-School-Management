import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { apiFetch } from '../../app/api/http.js';
import { formatDateIST } from '../../shared/utils/format.js';

export function ReviewsPage() {
  const qc = useQueryClient();
  const { data: reviews = [] } = useQuery({
    queryKey: ['reviews', 'all'],
    queryFn: () => apiFetch('/reviews'),
  });
  const { data: courses = [] } = useQuery({
    queryKey: ['public', 'courses'],
    queryFn: () => apiFetch('/enquiries/courses'),
  });

  const [learnerId, setLearnerId] = useState('1');
  const [offeredCourseId, setOfferedCourseId] = useState('');

  const reqMut = useMutation({
    mutationFn: (payload) => apiFetch('/reviews/request', { method: 'POST', body: payload }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reviews', 'all'] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reviews &amp; Next-Course Offers</h1>
        <p className="text-sm text-slate-500">
          Request feedback after a passed driving test and offer the next course.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Request a Review</h2>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600">Learner ID</label>
            <input
              type="number"
              min="1"
              value={learnerId}
              onChange={(e) => setLearnerId(e.target.value)}
              className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Offer Next Course (optional)</label>
            <select
              value={offeredCourseId}
              onChange={(e) => setOfferedCourseId(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">None</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() =>
              reqMut.mutate({
                learnerId: Number(learnerId),
                offeredCourseId: offeredCourseId ? Number(offeredCourseId) : undefined,
              })
            }
            disabled={reqMut.isPending}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Send Review Request
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">All Reviews ({reviews.length})</h2>
        <div className="mt-3 space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">{r.learner_name}</span>
                {r.rating ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {r.rating}/5
                  </span>
                ) : (
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    Pending submission
                  </span>
                )}
              </div>
              {r.comment && <p className="mt-1 text-slate-700">{r.comment}</p>}
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                <span>Requested: {formatDateIST(r.requested_at)}</span>
                {r.offered_course_name && (
                  <span>
                    Offered: <strong>{r.offered_course_name}</strong>{' '}
                    {r.offer_accepted ? '(Interested!)' : ''}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
