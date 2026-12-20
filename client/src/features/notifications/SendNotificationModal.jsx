import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Search, Send, Users } from 'lucide-react';
import {
  Badge,
  Button,
  ErrorBanner,
  Field,
  LoadingSpinner,
  Modal,
  inputClass,
} from '../../shared/ui/index.jsx';
import { fetchRecipients, sendNotification } from './api.js';

const ROLE_FILTERS = [
  { label: 'All', value: '' },
  { label: 'Learners', value: 'learner' },
  { label: 'Instructors', value: 'instructor' },
  { label: 'Office Staff', value: 'office_staff' },
  { label: 'Owner', value: 'owner' },
  { label: 'Guardians', value: 'guardian' },
];

const ROLE_COLOR = {
  owner: 'crimson',
  office_staff: 'indigo',
  instructor: 'emerald',
  learner: 'peach',
  guardian: 'neutral',
};

const CHANNELS = [
  { value: 'in_app', label: 'In-App Inbox (instant)' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'sms', label: 'SMS' },
  { value: 'email', label: 'Email' },
  { value: 'push', label: 'Push' },
];

export function SendNotificationModal({ open, onClose, onSent }) {
  const qc = useQueryClient();
  const [roleFilter, setRoleFilter] = useState('learner');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [channel, setChannel] = useState('in_app');
  const [alsoSendInApp, setAlsoSendInApp] = useState(true);

  const recipientsQ = useQuery({
    queryKey: ['notifications', 'recipients'],
    queryFn: () => fetchRecipients(),
    enabled: open,
  });

  const sendMut = useMutation({
    mutationFn: sendNotification,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      const count = res.recipientsCount ?? res.sent ?? 0;
      setSelectedIds([]);
      setTitle('');
      setMessage('');
      setChannel('in_app');
      setAlsoSendInApp(true);
      onSent?.(`Notification sent to ${count} recipient${count === 1 ? '' : 's'}.`);
      onClose?.();
    },
  });

  const allRecipients = recipientsQ.data || [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRecipients.filter((r) => {
      if (roleFilter && r.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (r.full_name || '').toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.phone || '').toLowerCase().includes(q) ||
        (r.learner_code || '').toLowerCase().includes(q)
      );
    });
  }, [allRecipients, roleFilter, search]);

  const selectedSet = new Set(selectedIds);
  const allVisibleSelected =
    filtered.length > 0 && filtered.every((r) => selectedSet.has(r.id));

  function toggleRecipient(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      const visibleIds = new Set(filtered.map((r) => r.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      const next = new Set(selectedIds);
      for (const r of filtered) next.add(r.id);
      setSelectedIds([...next]);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    sendMut.mutate({
      recipientUserIds: selectedIds,
      title,
      message,
      channel,
      alsoSendInApp: channel === 'in_app' ? true : alsoSendInApp,
    });
  }

  return (
    <Modal open={open} onClose={onClose} title="Send Notification">
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorBanner error={recipientsQ.error || sendMut.error} />

        {/* Recipients picker */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#555555]">
              <Users className="h-3.5 w-3.5 text-[#C81035]" />
              Recipients ({selectedIds.length} selected)
            </label>
            {filtered.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAllVisible}
                className="cursor-pointer text-xs font-semibold text-[#C81035] hover:underline"
              >
                {allVisibleSelected ? 'Deselect visible' : `Select all visible (${filtered.length})`}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ROLE_FILTERS.map((rf) => (
              <button
                key={rf.label}
                type="button"
                onClick={() => setRoleFilter(rf.value)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                  roleFilter === rf.value
                    ? 'bg-[#C81035] text-white'
                    : 'bg-[#F3EFED] text-[#666666] hover:bg-[#FCE6DC] hover:text-[#C81035]'
                }`}
              >
                {rf.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#999999]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone, email..."
              className={`${inputClass} pl-9`}
            />
          </div>

          <div className="max-h-44 overflow-y-auto rounded-2xl border border-[#F2E9E5] bg-[#FFFDFC] divide-y divide-[#F5ECE8]">
            {recipientsQ.isLoading ? (
              <div className="p-4">
                <LoadingSpinner label="Loading recipients..." />
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#888888]">
                No recipients match this filter.
              </div>
            ) : (
              filtered.map((r) => {
                const checked = selectedSet.has(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleRecipient(r.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs transition ${
                      checked ? 'bg-[#FDE8EC]/55' : 'hover:bg-[#FCE6DC]/35'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition ${
                          checked
                            ? 'border-[#C81035] bg-[#C81035] text-white'
                            : 'border-[#D5C9C4] bg-white'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#171717]">
                          {r.full_name}
                        </div>
                        <div className="truncate text-[11px] text-[#777777]">
                          {r.phone || r.email || r.learner_code || 'No contact'}
                        </div>
                      </div>
                    </div>
                    <Badge color={ROLE_COLOR[r.role] || 'neutral'} className="shrink-0 capitalize text-[10px]">
                      {r.role.replace('_', ' ')}
                    </Badge>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <Field label="Subject / Title" required>
          <input
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Tomorrow's lesson timing update"
            className={inputClass}
          />
        </Field>

        <Field label="Message" required>
          <textarea
            rows={3}
            required
            maxLength={2000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your notification message..."
            className={inputClass}
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Delivery Channel">
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className={inputClass}
            >
              {CHANNELS.map((ch) => (
                <option key={ch.value} value={ch.value}>
                  {ch.label}
                </option>
              ))}
            </select>
          </Field>
          {channel !== 'in_app' && (
            <label className="mt-6 flex cursor-pointer items-center gap-2 text-xs font-medium text-[#555555]">
              <input
                type="checkbox"
                checked={alsoSendInApp}
                onChange={(e) => setAlsoSendInApp(e.target.checked)}
              />
              Also deliver to recipient&apos;s In-App inbox
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={sendMut.isPending || selectedIds.length === 0 || !title.trim() || !message.trim()}
          >
            <Send className="h-4 w-4" />
            {sendMut.isPending
              ? 'Sending...'
              : `Send${selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}`}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
