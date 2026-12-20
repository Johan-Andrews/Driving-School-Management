import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { createQuestion, fetchQuestions, fetchReadinessRoster, toggleQuestion } from './api.js';

function TheorySearchPill({ value, onChange }) {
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
          ? 'w-full border-[#C81035]/40 pl-3.5 pr-4 shadow-md ring-2 ring-[#C81035]/10 sm:w-72'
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
        placeholder="Search learners or questions..."
        aria-label="Search learners or questions"
        className={`ml-2.5 w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none transition-opacity duration-300 ${
          expanded ? 'opacity-100' : 'pointer-events-none w-0 opacity-0'
        }`}
      />
    </div>
  );
}

export function QuestionBankPage() {
  const qc = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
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
  const q = searchQuery.trim().toLowerCase();
  const visibleRoster = (readyOnly ? roster.filter((r) => r.is_ready) : roster).filter(
    (r) => !q || [r.full_name, r.learner_code, r.phone].some((v) => String(v ?? '').toLowerCase().includes(q))
  );
  const visibleQuestions = questions.filter(
    (item) => !q || [item.body, item.category, item.language].some((v) => String(v ?? '').toLowerCase().includes(q))
  );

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
      {/*
       * From Uiverse.io by nikk7007 - https://uiverse.io/nikk7007/nasty-wasp-56
       * MIT License, Copyright (c) nikk7007 (Nikolas)
       *
       * From Uiverse.io by zanina-yassine - https://uiverse.io/zanina-yassine/perfect-penguin-77
       * MIT License, Copyright (c) zanina-yassine (Yassine Zanina)
       */}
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
        .uiverse-nw-btn {
          --nw-color: #00A97F;
          --nw-color2: rgb(10, 25, 30);
          padding: 0.45em 1em;
          background-color: transparent;
          border-radius: 6px;
          border: 0.3px solid var(--nw-color);
          transition: .5s;
          position: relative;
          overflow: hidden;
          cursor: pointer;
          z-index: 1;
          font-weight: 500;
          font-size: 12px;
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
          .qb-card, .uiverse-nw-btn, .uiverse-pp-btn { transition: none !important; transform: none !important; }
        }
      `}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#F2E9E5] bg-gradient-to-r from-white to-[#FCE6DC]/45 p-5 shadow-sm transition hover:shadow-md">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Theory Question Bank &amp; LL Readiness</h1>
          <p className="text-sm text-slate-500">
            Manage multilingual questions and see which learners are ready for next week’s RTO test.
          </p>
        </div>
        <TheorySearchPill value={searchQuery} onChange={setSearchQuery} />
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
                <tr key={r.learner_id} className="transition hover:translate-x-0.5 hover:bg-indigo-50/40">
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
      <section className="qb-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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
              className="uiverse-pp-btn"
            >
              {createMut.isPending ? 'Saving...' : 'Save Question'}
            </button>
          </div>
        </form>
      </section>

      {/* Question List */}
      <section className="qb-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Questions ({visibleQuestions.length})</h2>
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
              {visibleQuestions.map((qItem) => (
                <div
                  key={qItem.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3 transition duration-200 hover:translate-x-1 hover:border-indigo-200 hover:bg-slate-50/70 hover:shadow-sm"
                >
                  <div className="text-sm">
                    <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold uppercase">
                      {qItem.language}
                    </span>
                    <span className="font-medium text-slate-900">{qItem.body}</span>
                    <div className="mt-1 text-xs text-slate-500">
                      Correct: {qItem.options.find((o) => o.is_correct)?.body}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleMut.mutate({ id: qItem.id, isActive: !qItem.is_active })}
                    className="uiverse-nw-btn shrink-0"
                  >
                    {qItem.is_active ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
        </div>
      </section>
    </div>
  );
}
