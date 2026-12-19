import { ProgressPage } from './pages/ProgressPage.jsx';
import { HandoverPage } from './pages/HandoverPage.jsx';

export default [
  { path: '/progress', element: <ProgressPage />, roles: ['owner', 'office_staff', 'instructor', 'learner', 'guardian'] },
  { path: '/progress/handover', element: <HandoverPage />, roles: ['owner', 'office_staff', 'instructor'] },
];

