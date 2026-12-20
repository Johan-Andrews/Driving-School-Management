import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchSharedReport } from './api.js';
import { ReportContent } from './ReportsPage.jsx';
import { formatDateIST } from '../../shared/utils/format.js';
import { MemberDMotionStyles, ScrollProgressBar } from './motion.jsx';

export function SharedReportPage() {
  const { token } = useParams();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['reports', 'shared', token],
    queryFn: () => fetchSharedReport(token),
  });

  if (isLoading) return <div className="text-sm text-slate-500">Loading shared report...</div>;
  if (isError) {
    return (
      <div className="md-animate-in mx-auto max-w-lg rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
        <MemberDMotionStyles />
        <h2 className="font-bold">Link Unavailable</h2>
        <p className="mt-1 text-sm">{error.message}</p>
      </div>
    );
  }

  return (
    <div className="md-animate-in space-y-6">
      <MemberDMotionStyles />
      <ScrollProgressBar />
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-sky-50 p-4 text-sm text-indigo-900 shadow-sm">
        <strong>Read-only Shared Report</strong> • Expires {formatDateIST(data.share.expiresAt)}
      </div>
      <ReportContent data={data.summary} />
    </div>
  );
}
