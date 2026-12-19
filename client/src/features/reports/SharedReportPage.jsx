import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchSharedReport } from './api.js';
import { ReportContent } from './ReportsPage.jsx';
import { formatDateIST } from '../../shared/utils/format.js';

export function SharedReportPage() {
  const { token } = useParams();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['reports', 'shared', token],
    queryFn: () => fetchSharedReport(token),
  });

  if (isLoading) return <div className="text-sm text-slate-500">Loading shared report...</div>;
  if (isError) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
        <h2 className="font-bold">Link Unavailable</h2>
        <p className="mt-1 text-sm">{error.message}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900">
        <strong>Read-only Shared Report</strong> • Expires {formatDateIST(data.share.expiresAt)}
      </div>
      <ReportContent data={data.summary} />
    </div>
  );
}
