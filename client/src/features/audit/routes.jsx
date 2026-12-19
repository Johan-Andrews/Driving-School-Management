import { AuditPage } from './AuditPage.jsx';

export default [
  { path: '/audit', element: <AuditPage />, roles: ['owner'] },
];
