import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAuditLogs } from './api.js';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingSpinner, PageHeader, inputClass } from '../../shared/ui/index.jsx';
import { formatDateIST } from '../../shared/utils/format.js';

export function AuditPage() {
  const [filters, setFilters] = useState({ entityType: '', action: '', page: 1, pageSize: 25 });

  const { data, isLoading, error } = useQuery({
    queryKey: ['audit', filters],
    queryFn: () => fetchAuditLogs(filters),
  });

  const rows = data?.data || [];
  const meta = data?.meta || { page: 1, pageSize: 25, total: 0 };
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));

  return (
    <div>
      <PageHeader title="Audit Log" subtitle="Immutable trail of administrative and operational changes." />

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            placeholder="Entity type (e.g. learner, course, user)"
            value={filters.entityType}
            onChange={(e) => setFilters((f) => ({ ...f, entityType: e.target.value, page: 1 }))}
            className={inputClass}
          />
          <input
            type="text"
            placeholder="Action contains (e.g. updated, created)"
            value={filters.action}
            onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value, page: 1 }))}
            className={inputClass}
          />
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setFilters({ entityType: '', action: '', page: 1, pageSize: 25 })}
            >
              Reset Filters
            </Button>
          </div>
        </div>
      </Card>

      <ErrorBanner error={error} />
      {isLoading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <EmptyState title="No audit entries found" description="Actions taken in FirstGear will appear here." />
      ) : (
        <Card className="overflow-x-auto p-0 sm:p-0">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Time (IST)</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Changes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateIST(r.at)}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{r.actor_name || 'System'}</div>
                    {r.actor_role && <div className="text-xs capitalize text-slate-500">{r.actor_role.replace('_', ' ')}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge color="indigo">{r.action}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                    {r.entity_type} {r.entity_id ? `#${r.entity_id}` : ''}
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 font-mono text-xs text-slate-600" title={JSON.stringify(r.changes)}>
                    {r.changes ? JSON.stringify(r.changes) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span>
              Page {meta.page} of {totalPages} ({meta.total} entries)
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page >= totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
