import { useQuery } from '@tanstack/react-query';
import { fetchAuditLogs } from './api.js';
import { Badge, DataTable, EmptyState, ErrorBanner, LoadingSpinner, PageHeader } from '../../shared/ui/index.jsx';
import { formatDateIST } from '../../shared/utils/format.js';

export function AuditPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['audit'],
    queryFn: () => fetchAuditLogs({ pageSize: 100 }),
  });

  const rows = data?.data || [];

  const columns = [
    {
      key: 'at',
      label: 'Time (IST)',
      cellClassName: 'whitespace-nowrap text-[#666666]',
      render: (r) => formatDateIST(r.at),
    },
    {
      key: 'actor_name',
      label: 'Actor',
      sortValue: (r) => r.actor_name || 'System',
      render: (r) => (
        <div>
          <div className="font-medium text-[#171717]">{r.actor_name || 'System'}</div>
          {r.actor_role && <div className="text-xs capitalize text-[#666666]">{r.actor_role.replace('_', ' ')}</div>}
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      render: (r) => <Badge color="indigo">{r.action}</Badge>,
    },
    {
      key: 'entity_type',
      label: 'Entity',
      sortValue: (r) => `${r.entity_type} ${r.entity_id || ''}`,
      cellClassName: 'whitespace-nowrap text-[#171717]',
      render: (r) => `${r.entity_type}${r.entity_id ? ` #${r.entity_id}` : ''}`,
    },
    {
      key: 'changes',
      label: 'Changes',
      sortValue: (r) => (r.changes ? JSON.stringify(r.changes) : ''),
      cellClassName: 'max-w-xs truncate font-mono text-xs text-[#666666]',
      render: (r) => (r.changes ? JSON.stringify(r.changes) : '—'),
    },
  ];

  return (
    <div>
      <PageHeader title="Audit Log" subtitle="Immutable trail of administrative and operational changes." />

      <ErrorBanner error={error} />
      {isLoading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <EmptyState title="No audit entries found" description="Actions taken in FirstGear will appear here." />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          pageSize={10}
          searchPlaceholder="Search actor, action, entity..."
        />
      )}
    </div>
  );
}
