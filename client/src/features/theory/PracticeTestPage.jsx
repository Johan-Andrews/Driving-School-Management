import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Clock, Play, XCircle } from 'lucide-react';
import { fetchMyAttempts, startPracticeTest, submitPracticeTest } from './api.js';
import { formatDateIST } from '../../shared/utils/format.js';

export function PracticeTestPage() {
  const qc = useQueryClient();
  const { data: history } = useQuery({ queryKey: ['theory', 'mine'], queryFn: fetchMyAttempts });

  const [language, setLanguage] = useState('en');
  const [questionCount, setQuestionCount] = useState(5);
  const [session, setSession] = useState(null); // { attempt, questions }
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState(null);

  const startMut = useMutation({
    mutationFn: startPracticeTest,
    onSuccess: (data) => {
      setSession(data);
      setAnswers({});
      setResult(null);
      setSecondsLeft(data.attempt.time_limit_seconds || data.questions.length * 60);
    },
  });

  const submitMut = useMutation({
    mutationFn: ({ id, payload }) => submitPracticeTest(id, payload),
    onSuccess: (data) => {
      setResult(data);
      setSession(null);
      qc.invalidateQueries({ queryKey: ['theory', 'mine'] });
    },
  });

  useEffect(() => {
    if (!session || secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [session, secondsLeft]);

  useEffect(() => {
    if (session && secondsLeft === 0 && !submitMut.isPending) {
      handleSubmit();
    }
  }, [secondsLeft, session]);

  function handleSubmit() {
    if (!session) return;
    const payload = session.questions.map((q) => ({
      questionId: q.id,
      selectedOptionId: answers[q.id] || null,
    }));
    submitMut.mutate({ id: session.attempt.id, payload });
  }

  const readiness = history?.readiness;
  const attempts = history?.attempts || [];

  const totalSeconds = session?.attempt?.time_limit_seconds || (session?.questions?.length || 1) * 60;
  const timePct = session ? Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100)) : 100;
  const urgent = session && secondsLeft <= 60;
  const answeredCount = Object.keys(answers).length;
  const answeredPct = session ? Math.round((answeredCount / Math.max(1, session.questions.length)) * 100) : 0;

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6" style={{ animation: 'theoryFadeUp 0.5s cubic-bezier(0.22,1,0.36,1) both' }}>
      {/*
       * From Uiverse.io by nikk7007 - https://uiverse.io/nikk7007/nasty-wasp-56
       * MIT License, Copyright (c) nikk7007 (Nikolas)
       *
       * From Uiverse.io by zanina-yassine - https://uiverse.io/zanina-yassine/perfect-penguin-77
       * MIT License, Copyright (c) zanina-yassine (Yassine Zanina)
       */}
      <style>{`
        @keyframes theoryFadeUp {
          from { opacity: 0; transform: translateY(18px) scale(0.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes theoryPop {
          0% { opacity: 0; transform: scale(0.92); }
          70% { transform: scale(1.02); }
          100% { opacity: 1; transform: scale(1); }
        }
        .theory-card {
          transition: transform 0.22s cubic-bezier(0.22,1,0.36,1), box-shadow 0.25s ease;
        }
        .theory-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 28px rgba(200,16,53,0.08);
        }
        .theory-opt {
          transition: transform 0.18s cubic-bezier(0.34,1.56,0.64,1), border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
        }
        .theory-opt:hover { transform: translateY(-2px); }
        .theory-opt:active { transform: scale(0.98); }
        .uiverse-nw-btn {
          --nw-color: #00A97F;
          --nw-color2: rgb(10, 25, 30);
          padding: 0.75em 1.5em;
          background-color: transparent;
          border-radius: 6px;
          border: 0.3px solid var(--nw-color);
          transition: .5s;
          position: relative;
          overflow: hidden;
          cursor: pointer;
          z-index: 1;
          font-weight: 500;
          font-size: 14px;
          font-family: 'Roboto', 'Segoe UI', sans-serif;
          text-transform: uppercase;
          color: var(--nw-color);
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
          padding: 12px 17px;
          border: 0;
          border-radius: 7px;
          box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1);
          background: radial-gradient(ellipse at bottom, rgba(71, 81, 92, 1) 0%, rgba(11, 21, 30, 1) 45%);
          color: rgba(255, 255, 255, 0.66);
          font-size: 13px;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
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
          .theory-card, .theory-opt, .uiverse-nw-btn, .uiverse-pp-btn { transition: none !important; transform: none !important; }
        }
      `}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#F2E9E5] bg-gradient-to-r from-white to-[#FCE6DC]/45 p-5 shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">RTO Theory Practice Test</h1>
          <p className="text-sm text-slate-500">Timed mock test in English, Marathi, or Hindi.</p>
        </div>
        {readiness && (
          <div
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold shadow-sm transition hover:scale-[1.02] ${
              readiness.is_ready
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <Award className="h-4 w-4" />
            {readiness.is_ready
              ? `Test Ready (Avg ${readiness.avg_score_pct}%)`
              : `Avg ${readiness.avg_score_pct || 0}% (${readiness.attempts_considered || 0}/3 attempts)`}
          </div>
        )}
      </div>

      {/* Start Panel */}
      {!session && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Start a New Mock Test</h2>
          {startMut.isError && (
            <div className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {startMut.error.message}
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="en">English</option>
                <option value="mr">मराठी (Marathi)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Questions</label>
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value={5}>5 Questions (5 min)</option>
                <option value={10}>10 Questions (10 min)</option>
                <option value={15}>15 Questions (15 min)</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => startMut.mutate({ language, questionCount })}
              disabled={startMut.isPending}
              className="uiverse-pp-btn disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              {startMut.isPending ? 'Starting...' : 'Start Mock Test'}
            </button>
          </div>
        </div>
      )}

      {/* Active Test */}
      {session && (
        <div className="space-y-4">
          <div className="sticky top-16 z-10 rounded-2xl border border-indigo-200 bg-white/95 px-4 py-3 shadow-md backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-sm font-bold text-indigo-950">
                  Answered {answeredCount} / {session.questions.length}
                </span>
                <div className="mt-1.5 h-2 w-44 overflow-hidden rounded-full bg-indigo-100 sm:w-64">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#C81035] to-indigo-600 transition-all duration-300"
                    style={{ width: `${answeredPct}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <svg className="h-9 w-9 -rotate-90" viewBox="0 0 36 36">
                  <circle cx="18" cy="18" r="15" fill="none" stroke="#E2E8F0" strokeWidth="3.5" />
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke={urgent ? '#C81035' : '#4F46E5'}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={94.25}
                    strokeDashoffset={94.25 - (timePct / 100) * 94.25}
                    style={{ transition: 'stroke-dashoffset 0.9s linear' }}
                  />
                </svg>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-sm font-bold shadow-sm ${
                    urgent ? 'animate-pulse bg-red-100 text-[#C81035]' : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  {mins}:{secs}
                </span>
              </div>
            </div>
          </div>

          {session.questions.map((q, idx) => (
            <div
              key={q.id}
              style={{ animation: `theoryFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) ${idx * 55}ms both` }}
              className="theory-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                Q{idx + 1} • {q.category.replace('_', ' ')}
              </div>
              <p className="mt-1.5 text-base font-semibold text-slate-900">{q.body}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {q.options.map((opt) => {
                  const selected = answers[q.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAnswers((a) => ({ ...a, [q.id]: opt.id }))}
                      className={`theory-opt rounded-xl border px-4 py-3 text-left text-sm font-medium ${
                        selected
                          ? 'scale-[1.01] border-indigo-600 bg-indigo-50 text-indigo-900 shadow-sm ring-1 ring-indigo-600'
                          : 'border-slate-200 hover:border-indigo-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt.body}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitMut.isPending}
            className="uiverse-nw-btn w-full"
          >
            {submitMut.isPending ? 'Grading...' : 'Submit Practice Test'}
          </button>
        </div>
      )}

      {/* Result Review */}
      {result && (
        <div
          style={{ animation: 'theoryPop 0.5s cubic-bezier(0.22,1,0.36,1) both' }}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Test Result</h2>
              <p className="text-sm text-slate-500">
                Score: {result.attempt.correct_count} / {result.attempt.total_questions}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative flex h-16 w-16 items-center justify-center">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 60 60">
                  <circle cx="30" cy="30" r="24" fill="none" stroke="#E2E8F0" strokeWidth="5" />
                  <circle
                    cx="30"
                    cy="30"
                    r="24"
                    fill="none"
                    stroke={result.attempt.score_pct >= 60 ? '#10B981' : '#C81035'}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={150.8}
                    strokeDashoffset={150.8 - (result.attempt.score_pct / 100) * 150.8}
                    style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22,1,0.36,1)' }}
                  />
                </svg>
                <span className="absolute text-sm font-extrabold text-slate-900">{result.attempt.score_pct}%</span>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {result.review.map((r, i) => (
              <div
                key={r.question_id}
                style={{ animation: `theoryFadeUp 0.4s cubic-bezier(0.22,1,0.36,1) ${i * 60}ms both` }}
                className={`rounded-xl border p-4 transition hover:translate-x-1 ${
                  r.is_correct ? 'border-emerald-200 bg-emerald-50/50' : 'border-red-200 bg-red-50/50'
                }`}
              >
                <div className="flex items-start gap-2">
                  {r.is_correct ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  )}
                  <div className="text-sm">
                    <div className="font-semibold text-slate-900">
                      {i + 1}. {r.question_body}
                    </div>
                    {!r.is_correct && (
                      <div className="mt-1 text-red-700">
                        Your answer: {r.selected_body || 'Skipped'} • Correct:{' '}
                        <strong>{r.correct_body}</strong>
                      </div>
                    )}
                    {r.explanation && <div className="mt-1 text-slate-600">{r.explanation}</div>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Past Attempts */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Recent Attempts</h2>
        {attempts.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No attempts yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-400">
                <tr>
                  <th className="py-2">Date</th>
                  <th className="py-2">Language</th>
                  <th className="py-2">Score</th>
                  <th className="py-2">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2">{formatDateIST(a.submitted_at || a.started_at)}</td>
                    <td className="py-2 uppercase">{a.language}</td>
                    <td className="py-2">
                      {a.correct_count ?? '—'} / {a.total_questions}
                    </td>
                    <td className="py-2 font-semibold">{a.score_pct != null ? `${a.score_pct}%` : 'In progress'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
