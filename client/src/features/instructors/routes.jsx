import { InstructorsPage } from './pages/InstructorsPage.jsx';

export default [
  { path: '/scheduling/instructors', element: <InstructorsPage />, roles: ['owner', 'office_staff', 'instructor'] },
];

