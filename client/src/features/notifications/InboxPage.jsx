import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCheck,
  CheckCircle2,
  MessageSquareReply,
  Send,
} from 'lucide-react';
import { useAuth } from '../../app/auth/AuthContext.jsx';
import { formatDateIST } from '../../shared/utils/format.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  PageHeader,
  inputClass,
} from '../../shared/ui/index.jsx';
import {
  fetchInbox,
  fetchSentNotifications,
  markAllInboxRead,
  markInboxRead,
  replyToNotification,
} from './api.js';
import { SendNotificationModal } from './SendNotificationModal.jsx';

const TABS = [
  { label: 'All', value: 'all' },
  { label: 'Unread', value: 'unread' },
  { label: 'Read', value: 'read' },
];

const ROLE_COLOR = {
  owner: 'crimson',
  office_staff: 'indigo',
  instructor: 'emerald',
  learner: 'peach',
  guardian: 'neutral',
};

const CAN_SEND_ROLES = ['owner', 'office_staff', 'instructor'];

function ReplyThread({ item, currentUserId, onReplySuccess }) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');

  const replyMut = useMutation({
    mutationFn: () => replyToNotification(item.id, replyText.trim()),
    onSuccess: () => {
      setReplyText('');
      setReplyOpen(false);
      onReplySuccess?.('Reply sent.');
    },
  });

  const replies = item.replies || [];

  function handleSubmit(e) {
    e.preventDefault();
    if (!replyText.trim()) return;
    replyMut.mutate();
  }

  return (
    <div className="mt-3 space-y-2">
      {replies.length > 0 && (
        <div className="space-y-2 border-l-2 border-[#F5CBB8] pl-3.5">
          {replies.map((rep) => {
            const isMine = rep.sender_id === currentUserId;
            return (
              <div
                key={rep.id}
                className={`rounded-xl px-3 py-2 text-xs ${
                  isMine ? 'bg-[#FCE6DC]/60' : 'bg-[#F8F5F3]'
                }`}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-[#171717]">
                    {isMine ? 'You' : rep.sender_name || 'User'}
                  </span>
                  {rep.sender_role && (
                    <Badge color={ROLE_COLOR[rep.sender_role] || 'neutral'} className="capitalize text-[9px]">
                      {rep.sender_role.replace('_', ' ')}
                    </Badge>
                  )}
                  <span className="text-[10px] text-[#888888]">{formatDateIST(rep.created_at)}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[#333333]">{rep.message}</p>
              </div>
            );
          })}
        </div>
      )}

      {!replyOpen ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setReplyOpen(true);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#F3EFED] px-3 py-1 text-xs font-semibold text-[#555555] transition hover:bg-[#FCE6DC] hover:text-[#C81035]"
        >
          <MessageSquareReply className="h-3.5 w-3.5" />
          Reply
        </button>
      ) : (
        <form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          className="space-y-2 rounded-xl border border-[#F2E9E5] bg-white p-3"
        >
          <ErrorBanner error={replyMut.error} />
          <textarea
            rows={2}
            required
            maxLength={2000}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Write your reply..."
            className={inputClass}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setReplyOpen(false);
                setReplyText('');
                replyMut.reset();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={replyMut.isPending || !replyText.trim()}>
              <Send className="h-3.5 w-3.5" />
              {replyMut.isPending ? 'Sending...' : 'Send Reply'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function InboxPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [view, setView] = useState('inbox'); // 'inbox' | 'sent'
  const [filter, setFilter] = useState('all');
  const [composeOpen, setComposeOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const canSend = CAN_SEND_ROLES.includes(user?.role);

  const inboxQ = useQuery({
    queryKey: ['notifications', 'inbox', 'page', filter],
    queryFn: () => fetchInbox({ filter, pageSize: 50 }),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    staleTime: 5_000,
  });

  const sentQ = useQuery({
    queryKey: ['notifications', 'sent'],
    queryFn: () => fetchSentNotifications({ pageSize: 50 }),
    enabled: view === 'sent',
    refetchInterval: view === 'sent' ? 15_000 : false,
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['notifications'] });
  };

  const readMut = useMutation({
    mutationFn: markInboxRead,
    onSuccess: invalidateAll,
  });

  const readAllMut = useMutation({
    mutationFn: markAllInboxRead,
    onSuccess: invalidateAll,
  });

  const items = inboxQ.data?.data || [];
  const meta = inboxQ.data?.meta || { total: 0, unreadCount: 0 };
  const sentItems = sentQ.data?.data || [];
  const sentMeta = sentQ.data?.meta || { total: 0 };

  function handleSuccessNotice(msg) {
    setNotice(msg);
    invalidateAll();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle={
          canSend
            ? 'Send notifications, view incoming replies, and stay updated on school alerts.'
            : 'Messages from your owner, office staff, and instructors. Reply directly to any notification.'
        }
        actions={
          <>
            {view === 'inbox' && meta.unreadCount > 0 && (
              <Button
                variant="secondary"
                disabled={readAllMut.isPending}
                onClick={() => readAllMut.mutate()}
              >
                <CheckCheck className="h-4 w-4" />
                Mark all read ({meta.unreadCount})
              </Button>
            )}
            {canSend && (
              <Button onClick={() => setComposeOpen(true)}>
                <Send className="h-4 w-4" />
                Send Notification
              </Button>
            )}
          </>
        }
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#B7E4C7] bg-[#E9F7EF] px-4 py-3 text-sm font-medium text-[#1D6F42]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-base font-bold leading-none opacity-70 hover:opacity-100"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2E9E5] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setView('inbox')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                view === 'inbox'
                  ? 'bg-[#C81035] text-white shadow-sm'
                  : 'bg-[#F3EFED] text-[#666666] hover:bg-[#FCE6DC] hover:text-[#C81035]'
              }`}
            >
              <BellRing className="h-3.5 w-3.5" />
              Inbox ({meta.total})
              {meta.unreadCount > 0 && (
                <span className="ml-0.5 rounded-full bg-white/25 px-1.5 py-0.5 text-[10px] font-bold">
                  {meta.unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setView('sent')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                view === 'sent'
                  ? 'bg-[#C81035] text-white shadow-sm'
                  : 'bg-[#F3EFED] text-[#666666] hover:bg-[#FCE6DC] hover:text-[#C81035]'
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              Sent ({sentMeta.total})
            </button>
          </div>

          {view === 'inbox' && (
            <div className="flex flex-wrap gap-1.5">
              {TABS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setFilter(t.value)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                    filter === t.value
                      ? 'bg-[#171717] text-white'
                      : 'bg-[#F3EFED] text-[#666666] hover:bg-[#FCE6DC] hover:text-[#C81035]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4">
          {view === 'inbox' ? (
            <>
              <ErrorBanner error={inboxQ.error || readMut.error || readAllMut.error} />
              {inboxQ.isLoading ? (
                <LoadingSpinner label="Loading notifications..." />
              ) : items.length === 0 ? (
                <EmptyState
                  title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
                  description="New messages and alerts will appear here automatically."
                />
              ) : (
                <div className="divide-y divide-[#F5ECE8]">
                  {items.map((item) => {
                    const hasExternalAction =
                      item.action_url && item.action_url !== '/notifications/inbox';
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl px-4 py-4 transition ${
                          item.read_at ? 'bg-white' : 'bg-[#FDE8EC]/35'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {!item.read_at && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-[#C81035]" />
                              )}
                              <span className="text-sm font-bold text-[#171717]">
                                {item.title}
                              </span>
                              {item.sender_name ? (
                                <Badge
                                  color={ROLE_COLOR[item.sender_role] || 'neutral'}
                                  className="text-[10px]"
                                >
                                  From: {item.sender_name}
                                  {item.sender_role
                                    ? ` (${item.sender_role.replace('_', ' ')})`
                                    : ''}
                                </Badge>
                              ) : (
                                <Badge color="neutral" className="text-[10px]">
                                  System Alert
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#444444]">
                              {item.message}
                            </p>
                            <p className="mt-1 text-xs text-[#888888]">
                              {formatDateIST(item.created_at)}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {!item.read_at && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={readMut.isPending}
                                onClick={() => readMut.mutate(item.id)}
                              >
                                <Check className="h-3.5 w-3.5" />
                                Mark read
                              </Button>
                            )}
                            {hasExternalAction && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!item.read_at) readMut.mutate(item.id);
                                  navigate(item.action_url);
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FCE6DC] px-2.5 py-1 text-xs font-semibold text-[#C81035] hover:bg-[#F5CBB8]"
                              >
                                Open <ArrowRight className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        <ReplyThread
                          item={item}
                          currentUserId={user?.id}
                          onReplySuccess={handleSuccessNotice}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <>
              <ErrorBanner error={sentQ.error} />
              {sentQ.isLoading ? (
                <LoadingSpinner label="Loading sent notifications..." />
              ) : sentItems.length === 0 ? (
                <EmptyState
                  title="No sent notifications yet"
                  description={
                    canSend
                      ? 'Click "Send Notification" above to message learners, instructors, or staff.'
                      : 'Replies you send to notifications will appear here.'
                  }
                />
              ) : (
                <div className="divide-y divide-[#F5ECE8]">
                  {sentItems.map((item) => (
                    <div key={item.id} className="rounded-xl px-4 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#171717]">
                              {item.title}
                            </span>
                            <Badge
                              color={ROLE_COLOR[item.recipient_role] || 'neutral'}
                              className="text-[10px]"
                            >
                              To: {item.recipient_name}
                              {item.recipient_role
                                ? ` (${item.recipient_role.replace('_', ' ')})`
                                : ''}
                            </Badge>
                            {item.read_at ? (
                              <Badge color="emerald" className="text-[10px]">
                                Read
                              </Badge>
                            ) : (
                              <Badge color="peach" className="text-[10px]">
                                Unread
                              </Badge>
                            )}
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#444444]">
                            {item.message}
                          </p>
                          <p className="mt-1 text-xs text-[#888888]">
                            Sent {formatDateIST(item.created_at)}
                          </p>
                        </div>
                      </div>

                      <ReplyThread
                        item={item}
                        currentUserId={user?.id}
                        onReplySuccess={handleSuccessNotice}
                      />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </Card>

      {canSend && (
        <SendNotificationModal
          open={composeOpen}
          onClose={() => setComposeOpen(false)}
          onSent={handleSuccessNotice}
        />
      )}
    </div>
  );
}
