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

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">RTO Theory Practice Test</h1>
          <p className="text-sm text-slate-500">Timed mock test in English, Marathi, or Hindi.</p>
        </div>
        {readiness && (
          <div
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold ${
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
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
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
          <div className="sticky top-16 z-10 flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
            <span className="text-sm font-semibold text-indigo-900">
              Answered {Object.keys(answers).length} / {session.questions.length}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1 text-sm font-bold text-indigo-700 shadow-sm">
              <Clock className="h-4 w-4" />
              {mins}:{secs}
            </span>
          </div>

          {session.questions.map((q, idx) => (
            <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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
                      className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-600'
                          : 'border-slate-200 hover:bg-slate-50'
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
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700"
          >
            {submitMut.isPending ? 'Grading...' : 'Submit Practice Test'}
          </button>
        </div>
      )}

      {/* Result Review */}
      {result && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Test Result</h2>
              <p className="text-sm text-slate-500">
                Score: {result.attempt.correct_count} / {result.attempt.total_questions}
              </p>
            </div>
            <div className="text-3xl font-extrabold text-indigo-600">{result.attempt.score_pct}%</div>
          </div>

          <div className="mt-4 space-y-3">
            {result.review.map((r, i) => (
              <div
                key={r.question_id}
                className={`rounded-xl border p-4 ${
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
