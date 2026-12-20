import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { apiFetch } from '../../app/api/http.js';
import { formatDateIST } from '../../shared/utils/format.js';

function ReviewSearchPill({ value, onChange }) {
  const inputRef = useRef(null);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const expanded = focused || hovered || Boolean(value);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => inputRef.current?.focus()}
      className={`group flex h-11 cursor-text items-center overflow-hidden rounded-full border bg-white shadow-sm transition-all duration-500 ease-[cubic-bezier(0.25,1,0.25,1)] ${
        expanded
          ? 'w-full border-[#C81035]/40 pl-3.5 pr-4 shadow-md ring-2 ring-[#C81035]/10 sm:w-64'
          : 'w-11 border-slate-200 px-2.5 hover:border-[#C81035]/40 hover:shadow-md'
      }`}
    >
      <svg
        viewBox="0 0 30 30"
        className={`h-5 w-5 shrink-0 transition-transform duration-300 ${
          expanded ? 'text-[#C81035]' : 'text-slate-400 group-hover:scale-110 group-hover:text-[#C81035]'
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
        placeholder="Search learner or review..."
        aria-label="Search reviews"
        className={`ml-2.5 w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none transition-opacity duration-300 ${
          expanded ? 'opacity-100' : 'pointer-events-none w-0 opacity-0'
        }`}
      />
    </div>
  );
}

export function ReviewsPage() {
  const qc = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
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

  const q = searchQuery.trim().toLowerCase();
  const visibleReviews = reviews.filter(
    (r) => !q || [r.learner_name, r.comment, r.offered_course_name].some((v) => String(v ?? '').toLowerCase().includes(q))
  );

  return (
    <div className="space-y-6" style={{ animation: 'revFadeUp 0.5s cubic-bezier(0.22,1,0.36,1) both' }}>
      {/*
       * From Uiverse.io by zanina-yassine - https://uiverse.io/zanina-yassine/perfect-penguin-77
       * MIT License, Copyright (c) zanina-yassine (Yassine Zanina)
       */}
      <style>{`
        @keyframes revFadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .rev-card {
          transition: transform 0.24s cubic-bezier(0.22,1,0.36,1), box-shadow 0.25s ease, border-color 0.2s ease;
        }
        .rev-card:hover {
          transform: translateY(-3px) scale(1.005);
          box-shadow: 0 14px 28px rgba(200,16,53,0.08);
          border-color: #F3C5CE;
        }
        .uiverse-pp-btn {
          min-width: 120px;
          position: relative;
          cursor: pointer;
          padding: 12px 17px;
          border: 0;
          border-radius: 7px;
          box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1);
          background: radial-gradient(ellipse at bottom, rgba(71, 81, 92, 1) 0%, rgba(11, 21, 30, 1) 45%);
          color: rgba(255, 255, 255, 0.66);
          font-size: 13px;
          font-weight: 600;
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
          .rev-card, .uiverse-pp-btn { transition: none !important; transform: none !important; }
        }
      `}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#F2E9E5] bg-gradient-to-r from-white to-[#FCE6DC]/45 p-5 shadow-sm transition hover:shadow-md">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Reviews &amp; Next-Course Offers</h1>
          <p className="text-sm text-slate-500">
            Request feedback after a passed driving test and offer the next course.
          </p>
        </div>
        <ReviewSearchPill value={searchQuery} onChange={setSearchQuery} />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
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
            className="uiverse-pp-btn"
          >
            Send Review Request
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">All Reviews ({visibleReviews.length})</h2>
        <div className="mt-3 space-y-3">
          {visibleReviews.map((r, idx) => (
            <div
              key={r.id}
              style={{ animation: `revFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) ${idx * 55}ms both` }}
              className="rev-card rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">{r.learner_name}</span>
                {r.rating ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-600">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {r.rating}/5
                  </span>
                ) : (
                  <span className="animate-pulse rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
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
