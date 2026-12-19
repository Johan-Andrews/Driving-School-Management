import { UsersPage } from './UsersPage.jsx';
import { InstructorsPage } from './InstructorsPage.jsx';
import { InstructorDetailPage } from './InstructorDetailPage.jsx';

export default [
  { path: '/users', element: <UsersPage />, roles: ['owner'] },
  { path: '/instructors', element: <InstructorsPage />, roles: ['owner', 'office_staff'] },
  { path: '/instructors/:id', element: <InstructorDetailPage />, roles: ['owner', 'office_staff'] },
];
