import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { createQuestion, fetchQuestions, fetchReadinessRoster, toggleQuestion } from './api.js';

export function QuestionBankPage() {
  const qc = useQueryClient();
  const [langFilter, setLangFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [readyOnly, setReadyOnly] = useState(false);

  const queryStr = new URLSearchParams({
    includeInactive: 'true',
    ...(langFilter ? { language: langFilter } : {}),
    ...(catFilter ? { category: catFilter } : {}),
  }).toString();

  const { data: questions = [] } = useQuery({
    queryKey: ['theory', 'questions', langFilter, catFilter],
    queryFn: () => fetchQuestions(`?${queryStr}`),
  });
  const { data: roster = [] } = useQuery({
    queryKey: ['theory', 'readiness'],
    queryFn: fetchReadinessRoster,
  });
  const visibleRoster = readyOnly ? roster.filter((r) => r.is_ready) : roster;

  const [form, setForm] = useState({
    category: 'road_signs',
    language: 'en',
    body: '',
    explanation: '',
    opt0: '',
    opt1: '',
    opt2: '',
    opt3: '',
    correctIdx: 0,
  });

  const createMut = useMutation({
    mutationFn: createQuestion,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['theory', 'questions'] });
      setForm({
        category: 'road_signs',
        language: 'en',
        body: '',
        explanation: '',
        opt0: '',
        opt1: '',
        opt2: '',
        opt3: '',
        correctIdx: 0,
      });
    },
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }) => toggleQuestion(id, isActive),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['theory', 'questions'] }),
  });

  function handleCreate(e) {
    e.preventDefault();
    const opts = [form.opt0, form.opt1, form.opt2, form.opt3].map((body, idx) => ({
      body,
      isCorrect: idx === Number(form.correctIdx),
    }));
    createMut.mutate({
      category: form.category,
      language: form.language,
      body: form.body,
      explanation: form.explanation,
      options: opts,
    });
  }

  return (
    <div className="space-y-8" style={{ animation: 'qbFadeUp 0.5s cubic-bezier(0.22,1,0.36,1) both' }}>
      <style>{`
        @keyframes qbFadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .qb-card {
          transition: transform 0.22s cubic-bezier(0.22,1,0.36,1), box-shadow 0.25s ease, border-color 0.2s ease;
        }
        .qb-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 26px rgba(23,23,23,0.06);
        }
        @media (prefers-reduced-motion: reduce) {
          .qb-card { transition: none !important; transform: none !important; }
        }
      `}</style>
      <div className="rounded-3xl border border-[#F2E9E5] bg-gradient-to-r from-white to-[#FCE6DC]/45 p-5 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900">Theory Question Bank &amp; LL Readiness</h1>
        <p className="text-sm text-slate-500">
          Manage multilingual questions and see which learners are ready for next week’s RTO test.
        </p>
      </div>

      {/* Readiness Roster */}
      <section className="qb-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Learner Test Readiness</h2>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={readyOnly}
              onChange={(e) => setReadyOnly(e.target.checked)}
            />
            Show ready for test only
          </label>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-slate-400">
              <tr>
                <th className="py-2">Learner</th>
                <th className="py-2">Phone</th>
                <th className="py-2">Attempts (last 3)</th>
                <th className="py-2">Avg Score</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRoster.map((r) => (
                <tr key={r.learner_id}>
                  <td className="py-2 font-medium text-slate-900">
                    {r.full_name} <span className="text-xs text-slate-400">({r.learner_code})</span>
                  </td>
                  <td className="py-2">{r.phone}</td>
                  <td className="py-2">{r.attempts_considered}</td>
                  <td className="py-2 font-semibold">{r.avg_score_pct}%</td>
                  <td className="py-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        r.is_ready ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.is_ready ? 'Ready' : 'Needs Practice'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Question */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Plus className="h-4 w-4 text-indigo-600" />
          Add Theory Question
        </h2>
        <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="road_signs">Road Signs</option>
              <option value="rules">Traffic Rules</option>
              <option value="safety">Safety</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Language</label>
            <select
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="en">English</option>
              <option value="mr">Marathi</option>
              <option value="hi">Hindi</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600">Question Text</label>
            <input
              type="text"
              required
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx}>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <input
                  type="radio"
                  name="correctIdx"
                  checked={Number(form.correctIdx) === idx}
                  onChange={() => setForm({ ...form, correctIdx: idx })}
                />
                Option {idx + 1} {Number(form.correctIdx) === idx ? '(Correct)' : ''}
              </label>
              <input
                type="text"
                required
                value={form[`opt${idx}`]}
                onChange={(e) => setForm({ ...form, [`opt${idx}`]: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          ))}
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600">Explanation</label>
            <input
              type="text"
              value={form.explanation}
              onChange={(e) => setForm({ ...form, explanation: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={createMut.isPending}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {createMut.isPending ? 'Saving...' : 'Save Question'}
            </button>
          </div>
        </form>
      </section>

      {/* Question List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Questions ({questions.length})</h2>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by language"
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            >
              <option value="">All Languages</option>
              <option value="en">English</option>
              <option value="mr">Marathi</option>
              <option value="hi">Hindi</option>
            </select>
            <select
              aria-label="Filter by category"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            >
              <option value="">All Categories</option>
              <option value="road_signs">Road Signs</option>
              <option value="rules">Traffic Rules</option>
              <option value="safety">Safety</option>
            </select>
          </div>
        </div>
        <div className="mt-3 space-y-2">
              {questions.map((q) => (
                <div
                  key={q.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3 transition duration-200 hover:translate-x-1 hover:border-indigo-200 hover:bg-slate-50/70"
                >
                  <div className="text-sm">
                    <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold uppercase">
                      {q.language}
                    </span>
                    <span className="font-medium text-slate-900">{q.body}</span>
                    <div className="mt-1 text-xs text-slate-500">
                      Correct: {q.options.find((o) => o.is_correct)?.body}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleMut.mutate({ id: q.id, isActive: !q.is_active })}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition active:scale-95 ${
                      q.is_active ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    {q.is_active ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
        </div>
      </section>
    </div>
  );
}
