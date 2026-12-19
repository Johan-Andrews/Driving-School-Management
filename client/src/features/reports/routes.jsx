import { ReportsPage } from './ReportsPage.jsx';
import { SharedReportPage } from './SharedReportPage.jsx';

export default [
  { path: '/reports', element: <ReportsPage />, roles: ['owner', 'office_staff'] },
  { path: '/reports/shared/:token', element: <SharedReportPage />, roles: [] },
];
