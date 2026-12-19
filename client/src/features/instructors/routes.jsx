import { InstructorsPage } from './pages/InstructorsPage.jsx';

export default [
  { path: '/instructors', element: <InstructorsPage />, roles: ['owner', 'office_staff', 'instructor'] },
];

