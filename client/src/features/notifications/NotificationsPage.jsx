import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Play, Send } from 'lucide-react';
import { apiFetch } from '../../app/api/http.js';
import { formatDateIST } from '../../shared/utils/format.js';

function NotifSearchPill({ value, onChange }) {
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
        placeholder="Search alerts or templates..."
        aria-label="Search alerts or templates"
        className={`ml-2.5 w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none transition-opacity duration-300 ${
          expanded ? 'opacity-100' : 'pointer-events-none w-0 opacity-0'
        }`}
      />
    </div>
  );
}

export function NotificationsPage() {
  const qc = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [tplForm, setTplForm] = useState({
    code: '',
    channel: 'whatsapp',
    language: 'en',
    subject: '',
    body: '',
  });

  const { data: queue = [] } = useQuery({
    queryKey: ['notifications', 'list', statusFilter],
    queryFn: () => apiFetch(`/notifications${statusFilter ? `?status=${statusFilter}` : ''}`),
  });
  const { data: templates = [] } = useQuery({
    queryKey: ['notifications', 'templates'],
    queryFn: () => apiFetch('/notifications/templates'),
  });

  const runJobsMut = useMutation({
    mutationFn: () => apiFetch('/notifications/run-jobs', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications', 'list'] }),
  });

  const dispatchMut = useMutation({
    mutationFn: () => apiFetch('/notifications/dispatch', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications', 'list'] }),
  });

  const retryMut = useMutation({
    mutationFn: (id) => apiFetch(`/notifications/${id}/retry`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications', 'list'] }),
  });

  const saveTplMut = useMutation({
    mutationFn: (payload) => apiFetch('/notifications/templates', { method: 'PUT', body: payload }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications', 'templates'] });
      setTplForm({ code: '', channel: 'whatsapp', language: 'en', subject: '', body: '' });
    },
  });

  function handleSaveTemplate(e) {
    e.preventDefault();
    saveTplMut.mutate({
      ...tplForm,
      subject: tplForm.subject || null,
    });
  }

  const q = searchQuery.trim().toLowerCase();
  const visibleQueue = queue.filter(
    (n) =>
      !q ||
      [n.learner_name, n.user_name, n.channel, n.template_code, n.status].some((v) =>
        String(v ?? '').toLowerCase().includes(q)
      )
  );
  const visibleTemplates = templates.filter(
    (t) => !q || [t.code, t.channel, t.language, t.body].some((v) => String(v ?? '').toLowerCase().includes(q))
  );

  return (
    <div className="space-y-6" style={{ animation: 'notifFadeUp 0.5s cubic-bezier(0.22,1,0.36,1) both' }}>
      {/*
       * From Uiverse.io by nikk7007 - https://uiverse.io/nikk7007/nasty-wasp-56
       * MIT License, Copyright (c) nikk7007 (Nikolas)
       *
       * From Uiverse.io by zanina-yassine - https://uiverse.io/zanina-yassine/perfect-penguin-77
       * MIT License, Copyright (c) zanina-yassine (Yassine Zanina)
       */}
      <style>{`
        @keyframes notifFadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .notif-card {
          transition: transform 0.22s cubic-bezier(0.22,1,0.36,1), box-shadow 0.25s ease, border-color 0.2s ease;
        }
        .notif-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 26px rgba(200,16,53,0.08);
          border-color: #E2D5CF;
        }
        .uiverse-nw-btn {
          --nw-color: #00A97F;
          --nw-color2: rgb(10, 25, 30);
          padding: 0.65em 1.25em;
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
          gap: 6px;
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
          .notif-card, .uiverse-nw-btn, .uiverse-pp-btn { transition: none !important; transform: none !important; }
        }
      `}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#F2E9E5] bg-gradient-to-r from-white to-[#FCE6DC]/45 p-5 shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Notifications &amp; Reminder Jobs</h1>
          <p className="text-sm text-slate-500">
            Idempotent reminders for lessons, LL expiry, vehicle papers, and payment dues.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NotifSearchPill value={searchQuery} onChange={setSearchQuery} />
          <button
            type="button"
            onClick={() => dispatchMut.mutate()}
            disabled={dispatchMut.isPending}
            className="uiverse-nw-btn disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {dispatchMut.isPending ? 'Dispatching...' : 'Dispatch Queued'}
          </button>
          <button
            type="button"
            onClick={() => runJobsMut.mutate()}
            disabled={runJobsMut.isPending}
            className="uiverse-pp-btn disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {runJobsMut.isPending ? 'Running...' : 'Run Reminder Jobs & Dispatch'}
          </button>
        </div>
      </div>

      {dispatchMut.data && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
          Dispatched <strong>{dispatchMut.data.sent}</strong> of{' '}
          <strong>{dispatchMut.data.processed}</strong> queued messages ({dispatchMut.data.failed} failed).
        </div>
      )}

      {runJobsMut.data && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          Jobs checked at {formatDateIST(runJobsMut.data.jobs.checkedAt)} — Queued{' '}
          <strong>{runJobsMut.data.jobs.queued}</strong> new alerts, Dispatched{' '}
          <strong>{runJobsMut.data.dispatch.sent}</strong> messages.
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <BellRing className="h-4 w-4 text-indigo-600" />
            Notification Log ({visibleQueue.length})
          </h2>
          <div className="flex gap-1.5">
            {[
              { label: 'All', value: '' },
              { label: 'Queued', value: 'queued' },
              { label: 'Sent', value: 'sent' },
              { label: 'Failed', value: 'failed' },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  statusFilter === tab.value
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-slate-400">
              <tr>
                <th className="py-2">Recipient</th>
                <th className="py-2">Channel</th>
                <th className="py-2">Template</th>
                <th className="py-2">Status</th>
                <th className="py-2">Scheduled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleQueue.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-slate-400">
                    No notifications yet. Click &ldquo;Run Reminder Jobs &amp; Dispatch&rdquo; to generate alerts.
                  </td>
                </tr>
              ) : (
                visibleQueue.map((n) => (
                  <tr key={n.id} className="transition hover:bg-slate-50/80">
                    <td className="py-2 font-medium">{n.learner_name || n.user_name || 'System'}</td>
                    <td className="py-2 uppercase text-xs">{n.channel}</td>
                    <td className="py-2 font-mono text-xs">{n.template_code}</td>
                    <td className="py-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          n.status === 'sent'
                            ? 'bg-emerald-50 text-emerald-700'
                            : n.status === 'failed'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            n.status === 'sent'
                              ? 'bg-emerald-500'
                              : n.status === 'failed'
                                ? 'animate-ping bg-red-500'
                                : 'animate-pulse bg-amber-500'
                          }`}
                        />
                        {n.status}
                      </span>
                      {n.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => retryMut.mutate(n.id)}
                          className="ml-2 text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          Retry
                        </button>
                      )}
                    </td>
                    <td className="py-2 text-xs text-slate-500">{formatDateIST(n.scheduled_for)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Templates ({visibleTemplates.length})</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {visibleTemplates.map((t) => (
            <div key={`${t.code}-${t.channel}-${t.language}`} className="notif-card rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-800">
                <span className="font-mono">{t.code} ({t.language})</span>
                <div className="flex items-center gap-2">
                  <span className="uppercase text-indigo-600">{t.channel}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setTplForm({
                        code: t.code,
                        channel: t.channel,
                        language: t.language,
                        subject: t.subject || '',
                        body: t.body,
                      })
                    }
                    className="text-indigo-600 hover:underline"
                  >
                    Edit
                  </button>
                </div>
              </div>
              <p className="mt-1 text-slate-600">{t.body}</p>
            </div>
          ))}
        </div>

        <form onSubmit={handleSaveTemplate} className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-600">Template Code</label>
            <input
              type="text"
              required
              placeholder="e.g. lesson_reminder"
              value={tplForm.code}
              onChange={(e) => setTplForm({ ...tplForm, code: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Channel</label>
            <select
              value={tplForm.channel}
              onChange={(e) => setTplForm({ ...tplForm, channel: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
              <option value="email">Email</option>
              <option value="push">Push</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Language</label>
            <select
              value={tplForm.language}
              onChange={(e) => setTplForm({ ...tplForm, language: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="en">English</option>
              <option value="mr">Marathi</option>
              <option value="hi">Hindi</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-slate-600">Subject (optional, for email)</label>
            <input
              type="text"
              value={tplForm.subject}
              onChange={(e) => setTplForm({ ...tplForm, subject: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-slate-600">Body (use {'{{variable}}'} placeholders)</label>
            <textarea
              rows={2}
              required
              value={tplForm.body}
              onChange={(e) => setTplForm({ ...tplForm, body: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          {saveTplMut.isError && (
            <div className="sm:col-span-3 text-xs text-red-600">{saveTplMut.error.message}</div>
          )}
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={saveTplMut.isPending}
              className="uiverse-pp-btn disabled:opacity-50"
            >
              {saveTplMut.isPending ? 'Saving...' : 'Save Template (Owner)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
