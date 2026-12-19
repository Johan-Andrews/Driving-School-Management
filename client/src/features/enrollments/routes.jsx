import { EnrollmentsPage } from './EnrollmentsPage.jsx';

export default [
  { path: '/enrollments', element: <EnrollmentsPage />, roles: ['owner', 'office_staff'] },
];
