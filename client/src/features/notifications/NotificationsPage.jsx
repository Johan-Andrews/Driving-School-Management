import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Play } from 'lucide-react';
import { apiFetch } from '../../app/api/http.js';
import { formatDateIST } from '../../shared/utils/format.js';

export function NotificationsPage() {
  const qc = useQueryClient();
  const { data: queue = [] } = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: () => apiFetch('/notifications'),
  });
  const { data: templates = [] } = useQuery({
    queryKey: ['notifications', 'templates'],
    queryFn: () => apiFetch('/notifications/templates'),
  });

  const runJobsMut = useMutation({
    mutationFn: () => apiFetch('/notifications/run-jobs', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications', 'list'] }),
  });

  const retryMut = useMutation({
    mutationFn: (id) => apiFetch(`/notifications/${id}/retry`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications', 'list'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications &amp; Reminder Jobs</h1>
          <p className="text-sm text-slate-500">
            Idempotent reminders for lessons, LL expiry, vehicle papers, and payment dues.
          </p>
        </div>
        <button
          type="button"
          onClick={() => runJobsMut.mutate()}
          disabled={runJobsMut.isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <Play className="h-4 w-4" />
          {runJobsMut.isPending ? 'Running...' : 'Run Reminder Jobs & Dispatch'}
        </button>
      </div>

      {runJobsMut.data && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          Jobs checked at {formatDateIST(runJobsMut.data.jobs.checkedAt)} — Queued{' '}
          <strong>{runJobsMut.data.jobs.queued}</strong> new alerts, Dispatched{' '}
          <strong>{runJobsMut.data.dispatch.sent}</strong> messages.
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <BellRing className="h-4 w-4 text-indigo-600" />
          Notification Log ({queue.length})
        </h2>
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
              {queue.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-slate-400">
                    No notifications yet. Click &ldquo;Run Reminder Jobs &amp; Dispatch&rdquo; to generate alerts.
                  </td>
                </tr>
              ) : (
                queue.map((n) => (
                  <tr key={n.id}>
                    <td className="py-2 font-medium">{n.learner_name || n.user_name || 'System'}</td>
                    <td className="py-2 uppercase text-xs">{n.channel}</td>
                    <td className="py-2 font-mono text-xs">{n.template_code}</td>
                    <td className="py-2">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold capitalize">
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
        <h2 className="text-base font-bold text-slate-900">Templates ({templates.length})</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {templates.map((t) => (
            <div key={`${t.code}-${t.channel}-${t.language}`} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-800">
                <span className="font-mono">{t.code}</span>
                <span className="uppercase text-indigo-600">{t.channel}</span>
              </div>
              <p className="mt-1 text-slate-600">{t.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
