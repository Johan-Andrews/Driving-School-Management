import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Ban,
  BellRing,
  CheckCircle2,
  Play,
  RotateCcw,
  Search,
  Send,
} from 'lucide-react';
import { formatDateIST } from '../../shared/utils/format.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  LoadingSpinner,
  PageHeader,
  inputClass,
} from '../../shared/ui/index.jsx';
import {
  cancelNotification,
  dispatchQueued,
  fetchNotifications,
  fetchProviderStatus,
  fetchTemplates,
  retryNotification,
  runReminderJobs,
  saveTemplate,
} from './api.js';
import { SendNotificationModal } from './SendNotificationModal.jsx';

const EMPTY_TEMPLATE = {
  code: '',
  channel: 'whatsapp',
  language: 'en',
  subject: '',
  body: '',
};

const STATUS_TABS = [
  { label: 'All', value: '' },
  { label: 'Queued', value: 'queued' },
  { label: 'Sent', value: 'sent' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Failed', value: 'failed' },
  { label: 'Cancelled', value: 'cancelled' },
];

const CHANNELS = ['in_app', 'whatsapp', 'sms', 'email', 'push'];

const STATUS_BADGE_COLOR = {
  queued: 'peach',
  sent: 'indigo',
  delivered: 'emerald',
  failed: 'red',
  cancelled: 'neutral',
};

const CHANNEL_LABEL = {
  in_app: 'In-App',
  email: 'Email (SMTP)',
  whatsapp: 'WhatsApp Cloud',
  sms: 'SMS',
  push: 'Push',
};

function extractClientPlaceholders(text = '') {
  const found = new Set();
  const re = /\{\{\s*([^{}]+?)\s*\}\}/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    found.add(m[1]);
  }
  return [...found];
}

export function NotificationsPage() {
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [tplForm, setTplForm] = useState(EMPTY_TEMPLATE);
  const [editingTemplate, setEditingTemplate] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  const providersQ = useQuery({
    queryKey: ['notifications', 'providers'],
    queryFn: fetchProviderStatus,
  });

  const notificationsQ = useQuery({
    queryKey: ['notifications', 'list', statusFilter, channelFilter, searchQuery],
    queryFn: () =>
      fetchNotifications({
        status: statusFilter,
        channel: channelFilter,
        q: searchQuery.trim(),
        pageSize: 100,
      }),
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });

  const templatesQ = useQuery({
    queryKey: ['notifications', 'templates'],
    queryFn: fetchTemplates,
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['notifications', 'list'] });
    qc.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    qc.invalidateQueries({ queryKey: ['notifications', 'inbox'] });
  };

  const runJobsMut = useMutation({
    mutationFn: runReminderJobs,
    onSuccess: (res) => {
      invalidateAll();
      const j = res.jobs || {};
      const b = j.byJob || {};
      const d = res.dispatch || {};
      const unconfNote =
        d.skippedUnconfigured > 0
          ? ` ${d.skippedUnconfigured} left queued (external provider not configured).`
          : '';
      setNotice({
        type: d.failed > 0 ? 'warn' : 'ok',
        text: `Checked at ${formatDateIST(j.checkedAt)}: generated ${j.queued} (Lessons ${b.lessons ?? 0}, LL Expiry ${b.licenceExpiry ?? 0}, Test Eligible ${b.testEligible ?? 0}, Vehicle Docs ${b.vehicleDocs ?? 0}, Service ${b.vehicleService ?? 0}, Payments ${b.payments ?? 0}, Enquiries ${b.enquiries ?? 0}), skipped ${j.skippedDuplicates ?? 0} duplicates. Dispatch: ${d.delivered ?? 0} delivered, ${d.sent ?? 0} sent, ${d.failed ?? 0} failed.${unconfNote}`,
      });
    },
    onError: (err) => setNotice({ type: 'error', text: err.message }),
  });

  const dispatchMut = useMutation({
    mutationFn: dispatchQueued,
    onSuccess: (d) => {
      invalidateAll();
      const unconfNote =
        d.skippedUnconfigured > 0
          ? ` ${d.skippedUnconfigured} left queued (provider not configured).`
          : '';
      setNotice({
        type: d.failed > 0 ? 'warn' : 'ok',
        text: `Processed ${d.processed}: ${d.delivered} delivered, ${d.sent} sent, ${d.failed} failed, ${d.retrying ?? 0} scheduled for retry.${unconfNote}`,
      });
    },
    onError: (err) => setNotice({ type: 'error', text: err.message }),
  });

  const retryMut = useMutation({
    mutationFn: (id) => retryNotification(id),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'ok', text: 'Notification reset to queued. Click "Dispatch Queued" to attempt delivery.' });
    },
    onError: (err) => setNotice({ type: 'error', text: err.message }),
  });

  const cancelMut = useMutation({
    mutationFn: (id) => cancelNotification(id),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'ok', text: 'Queued notification cancelled.' });
    },
    onError: (err) => setNotice({ type: 'error', text: err.message }),
  });

  const saveTplMut = useMutation({
    mutationFn: (payload) => saveTemplate(payload),
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['notifications', 'templates'] });
      invalidateAll();
      setTplForm(EMPTY_TEMPLATE);
      setEditingTemplate(false);
      setNotice({ type: 'ok', text: `Saved template '${saved.code}' (${saved.channel}, ${saved.language}).` });
    },
  });

  function handleEditTemplate(t) {
    setTplForm({
      code: t.code,
      channel: t.channel,
      language: t.language,
      subject: t.subject || '',
      body: t.body,
    });
    setEditingTemplate(true);
    saveTplMut.reset();
  }

  function handleCancelEdit() {
    setTplForm(EMPTY_TEMPLATE);
    setEditingTemplate(false);
    saveTplMut.reset();
  }

  function handleSaveTemplate(e) {
    e.preventDefault();
    saveTplMut.mutate({
      ...tplForm,
      subject: tplForm.subject || null,
    });
  }

  const queue = notificationsQ.data?.data || [];
  const totalCount = notificationsQ.data?.meta?.total ?? queue.length;
  const templates = templatesQ.data || [];
  const providerStatus = providersQ.data || {};
  const previewPlaceholders = [
    ...new Set([
      ...extractClientPlaceholders(tplForm.subject),
      ...extractClientPlaceholders(tplForm.body),
    ]),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications & Reminder Jobs"
        subtitle="Manage delivery providers, reminder jobs, notification log, and multilingual templates."
        actions={
          <>
            <Button onClick={() => setComposeOpen(true)}>
              <Send className="h-4 w-4" />
              Send Notification
            </Button>
            <Button variant="secondary" onClick={() => dispatchMut.mutate()} disabled={dispatchMut.isPending}>
              <Send className="h-4 w-4" />
              {dispatchMut.isPending ? 'Dispatching...' : 'Dispatch Queued'}
            </Button>
            <Button variant="outline" onClick={() => runJobsMut.mutate()} disabled={runJobsMut.isPending}>
              <Play className="h-4 w-4" />
              {runJobsMut.isPending ? 'Running...' : 'Run Reminder Jobs & Dispatch'}
            </Button>
          </>
        }
      />

      {notice && (
        <div
          className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium ${
            notice.type === 'error'
              ? 'border-[#F3C5CE] bg-[#FDE8EC] text-[#A30C2A]'
              : notice.type === 'warn'
                ? 'border-[#F5CBB8] bg-[#FCE6DC] text-[#9A3412]'
                : 'border-[#B7E4C7] bg-[#E9F7EF] text-[#1D6F42]'
          }`}
        >
          <div className="flex items-start gap-2">
            {notice.type === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-base font-bold leading-none opacity-70 hover:opacity-100"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {/* Provider Configuration Status */}
      <Card>
        <h2 className="text-sm font-bold text-[#171717]">Delivery Providers</h2>
        <p className="mt-0.5 text-xs text-[#666666]">
          Unconfigured external channels remain <strong>queued</strong> until credentials are added in <code>server/.env</code>.
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {CHANNELS.map((ch) => {
            const info = providerStatus[ch];
            const configured = Boolean(info?.configured);
            return (
              <div
                key={ch}
                className="rounded-xl border border-[#F2E9E5] bg-[#FFFDFC] p-3 text-xs"
                title={info?.reason || ''}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#171717]">{CHANNEL_LABEL[ch]}</span>
                  <Badge color={configured ? 'emerald' : 'peach'}>
                    {configured ? 'Ready' : 'Not set'}
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] text-[#666666]">
                  {configured ? info?.provider : 'Stays queued'}
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Notification Log */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2E9E5] pb-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#171717]">
            <BellRing className="h-4 w-4 text-[#C81035]" />
            Notification Log ({totalCount})
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                  statusFilter === tab.value
                    ? 'bg-[#C81035] text-white shadow-sm'
                    : 'bg-[#F3EFED] text-[#666666] hover:bg-[#FCE6DC] hover:text-[#C81035]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#999999]" />
            <input
              type="text"
              placeholder="Search recipient, phone, email, template..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`${inputClass} pl-9`}
            />
          </div>
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className={`${inputClass} sm:w-44`}
          >
            <option value="">All channels</option>
            {CHANNELS.map((ch) => (
              <option key={ch} value={ch}>
                {CHANNEL_LABEL[ch]}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4">
          <ErrorBanner error={notificationsQ.error || retryMut.error || cancelMut.error} />
          {notificationsQ.isLoading ? (
            <LoadingSpinner label="Loading notifications..." />
          ) : queue.length === 0 ? (
            <EmptyState
              title="No notifications found"
              description={
                statusFilter || channelFilter || searchQuery
                  ? 'No notifications match your current filters.'
                  : 'Click "Run Reminder Jobs & Dispatch" to generate alerts.'
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#F2E9E5] text-[11px] font-semibold uppercase tracking-wide text-[#888888]">
                  <tr>
                    <th className="py-2.5 pr-3">Recipient</th>
                    <th className="py-2.5 pr-3">Channel</th>
                    <th className="py-2.5 pr-3">Template &amp; Message</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5">Timeline (IST)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5ECE8]">
                  {queue.map((n) => (
                    <tr key={n.id} className="align-top">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-[#171717]">
                          {n.learner_name || n.user_name || 'System'}
                        </div>
                        <div className="text-xs text-[#666666]">{n.recipient_contact || 'No contact'}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <Badge color="neutral" className="uppercase text-[10px]">
                          {n.channel}
                        </Badge>
                      </td>
                      <td className="max-w-md py-3 pr-3">
                        <div className="font-mono text-xs font-semibold text-[#C81035]">
                          {n.template_code}
                        </div>
                        <div className="mt-0.5 text-xs text-[#555555]">
                          {n.rendered_message || n.payload}
                        </div>
                        {n.error && (
                          <div className="mt-1 text-xs font-medium text-[#A30C2A]">
                            Note: {n.error}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge color={STATUS_BADGE_COLOR[n.status] || 'neutral'} className="capitalize">
                            {n.status}
                          </Badge>
                          {n.attempts > 0 && (
                            <span className="text-[10px] text-[#888888]">
                              Attempts: {n.attempts}/{n.max_attempts}
                            </span>
                          )}
                          <div className="flex flex-wrap gap-1">
                            {n.status === 'failed' && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={retryMut.isPending}
                                onClick={() => retryMut.mutate(n.id)}
                              >
                                <RotateCcw className="h-3 w-3" />
                                Retry
                              </Button>
                            )}
                            {n.status === 'queued' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={cancelMut.isPending}
                                onClick={() => cancelMut.mutate(n.id)}
                              >
                                <Ban className="h-3 w-3" />
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-3 text-xs text-[#666666]">
                        <div>Sched: {formatDateIST(n.scheduled_for)}</div>
                        {n.sent_at && <div>Sent: {formatDateIST(n.sent_at)}</div>}
                        {n.delivered_at && (
                          <div className="text-[#1D6F42]">Delivered: {formatDateIST(n.delivered_at)}</div>
                        )}
                        {n.read_at && <div className="text-[#C81035]">Read: {formatDateIST(n.read_at)}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>

      {/* Templates */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2E9E5] pb-3">
          <h2 className="text-base font-bold text-[#171717]">Templates ({templates.length})</h2>
          <span className="text-xs text-[#666666]">Owner-only template management</span>
        </div>

        <div className="mt-4">
          <ErrorBanner error={templatesQ.error} />
          {templatesQ.isLoading ? (
            <LoadingSpinner label="Loading templates..." />
          ) : templates.length === 0 ? (
            <EmptyState title="No templates configured" description="Add a template below." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {templates.map((t) => (
                <div
                  key={`${t.code}-${t.channel}-${t.language}`}
                  className="rounded-xl border border-[#F2E9E5] bg-[#FFFDFC] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold text-[#171717]">
                    <span className="font-mono">
                      {t.code} <span className="text-[#888888]">({t.language})</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge color="peach" className="uppercase text-[10px]">
                        {t.channel}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => handleEditTemplate(t)}
                        className="cursor-pointer font-semibold text-[#C81035] hover:underline"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                  {t.subject && (
                    <div className="mt-1 font-medium text-[#171717]">Subject: {t.subject}</div>
                  )}
                  <p className="mt-1 text-[#666666]">{t.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSaveTemplate} className="mt-6 space-y-4 border-t border-[#F2E9E5] pt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#171717]">
              {editingTemplate ? `Edit Template: ${tplForm.code}` : 'Create / Update Template'}
            </h3>
            {editingTemplate && (
              <Button variant="ghost" size="sm" onClick={handleCancelEdit}>
                Cancel Edit
              </Button>
            )}
          </div>

          <ErrorBanner error={saveTplMut.error} />

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Template Code" required hint="lowercase_snake_case">
              <input
                type="text"
                required
                pattern="[a-z0-9_]+"
                placeholder="e.g. lesson_reminder"
                value={tplForm.code}
                onChange={(e) => setTplForm({ ...tplForm, code: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Channel" required>
              <select
                value={tplForm.channel}
                onChange={(e) => setTplForm({ ...tplForm, channel: e.target.value })}
                className={inputClass}
              >
                {CHANNELS.map((ch) => (
                  <option key={ch} value={ch}>
                    {CHANNEL_LABEL[ch]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Language" required>
              <select
                value={tplForm.language}
                onChange={(e) => setTplForm({ ...tplForm, language: e.target.value })}
                className={inputClass}
              >
                <option value="en">English</option>
                <option value="mr">Marathi</option>
                <option value="hi">Hindi</option>
              </select>
            </Field>
          </div>

          <Field label="Subject" hint="Used for email and in-app notification title">
            <input
              type="text"
              value={tplForm.subject}
              onChange={(e) => setTplForm({ ...tplForm, subject: e.target.value })}
              className={inputClass}
            />
          </Field>

          <Field label="Body" required hint="Use {{name}}, {{date}}, {{time}}, {{course}}, {{instructor}}">
            <textarea
              rows={2}
              required
              value={tplForm.body}
              onChange={(e) => setTplForm({ ...tplForm, body: e.target.value })}
              className={inputClass}
            />
          </Field>

          {previewPlaceholders.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-[#666666]">Detected placeholders:</span>
              {previewPlaceholders.map((p) => (
                <Badge key={p} color="crimson" className="font-mono text-[10px]">
                  {`{{${p}}}`}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={saveTplMut.isPending}>
              {saveTplMut.isPending ? 'Saving...' : 'Save Template'}
            </Button>
          </div>
        </form>
      </Card>

      <SendNotificationModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        onSent={(msg) => {
          invalidateAll();
          setNotice({ type: 'ok', text: msg });
        }}
      />
    </div>
  );
}
