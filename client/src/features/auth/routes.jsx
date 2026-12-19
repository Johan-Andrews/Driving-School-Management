import { DashboardPage } from './DashboardPage.jsx';
import { RegisterPage } from './RegisterPage.jsx';

export default [
  { path: '/register', element: <RegisterPage /> },
  {
    path: '/dashboard',
    element: <DashboardPage />,
    roles: ['owner', 'office_staff', 'instructor', 'learner', 'guardian'],
  },
];
