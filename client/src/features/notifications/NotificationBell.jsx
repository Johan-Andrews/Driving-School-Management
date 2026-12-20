import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { formatDateIST } from '../../shared/utils/format.js';
import { fetchInbox, fetchUnreadCount, markAllInboxRead, markInboxRead } from './api.js';

export function NotificationBell() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('unread');
  const wrapRef = useRef(null);

  const countQ = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: fetchUnreadCount,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    staleTime: 5_000,
  });

  const inboxQ = useQuery({
    queryKey: ['notifications', 'inbox', 'dropdown', filter],
    queryFn: () => fetchInbox({ filter, pageSize: 8 }),
    enabled: open,
    refetchInterval: open ? 15_000 : false,
  });

  const readMut = useMutation({
    mutationFn: markInboxRead,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      qc.invalidateQueries({ queryKey: ['notifications', 'inbox'] });
    },
  });

  const readAllMut = useMutation({
    mutationFn: markAllInboxRead,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      qc.invalidateQueries({ queryKey: ['notifications', 'inbox'] });
    },
  });

  useEffect(() => {
    function handleOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const unreadCount = countQ.data?.unreadCount ?? 0;
  const items = inboxQ.data?.data || [];

  function handleItemClick(item) {
    if (!item.read_at) {
      readMut.mutate(item.id);
    }
    setOpen(false);
    if (item.action_url) {
      navigate(item.action_url);
    } else {
      navigate('/notifications/inbox');
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#171717] transition hover:bg-[#FCE6DC]/80"
        aria-label="Open notifications"
        title="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#C81035] px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#F2E9E5] bg-white edrive-hero-shadow sm:w-96">
          <div className="flex items-center justify-between gap-2 border-b border-[#F2E9E5] px-4 py-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#171717]">Notifications</h3>
              <p className="text-[11px] text-[#666666]">{unreadCount} unread</p>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="inline-flex rounded-full bg-[#F3EFED] p-0.5 text-[10px] font-semibold">
                {['unread', 'all'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFilter(mode)}
                    className={`cursor-pointer rounded-full px-2.5 py-0.5 capitalize transition ${
                      filter === mode ? 'bg-[#C81035] text-white' : 'text-[#666666] hover:text-[#171717]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={readAllMut.isPending}
                  onClick={() => readAllMut.mutate()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FCE6DC] px-2 py-1 text-[10px] font-semibold text-[#C81035] hover:bg-[#F5CBB8] disabled:opacity-50"
                  title="Mark all as read"
                >
                  <CheckCheck className="h-3 w-3" /> All
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#F5ECE8]">
            {inboxQ.isLoading ? (
              <div className="px-4 py-8 text-center text-xs text-[#666666]">Loading notifications...</div>
            ) : inboxQ.isError ? (
              <div className="px-4 py-6 text-center text-xs text-[#A30C2A]">{inboxQ.error.message}</div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#888888]">
                {filter === 'unread' ? 'You are all caught up!' : 'No notifications yet.'}
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleItemClick(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleItemClick(item);
                    }
                  }}
                  className={`flex cursor-pointer items-start justify-between gap-2.5 px-4 py-3 text-left transition hover:bg-[#FCE6DC]/35 ${
                    item.read_at ? 'bg-white' : 'bg-[#FDE8EC]/35'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {!item.read_at && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#C81035]" />
                      )}
                      <span className="truncate text-xs font-bold capitalize text-[#171717]">
                        {item.title}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-[#555555]">{item.message}</p>
                    <p className="mt-1 text-[10px] text-[#888888]">{formatDateIST(item.created_at)}</p>
                  </div>
                  {!item.read_at && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        readMut.mutate(item.id);
                      }}
                      className="shrink-0 rounded-full p-1 text-[#C81035] hover:bg-[#FCE6DC]"
                      title="Mark as read"
                      aria-label="Mark as read"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate('/notifications/inbox');
            }}
            className="block w-full cursor-pointer border-t border-[#F2E9E5] bg-[#FFFDFC] py-2.5 text-center text-xs font-bold text-[#C81035] transition hover:bg-[#FCE6DC]/50"
          >
            View all notifications
          </button>
        </div>
      )}
    </div>
  );
}
