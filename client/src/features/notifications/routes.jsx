import { InboxPage } from './InboxPage.jsx';
import { NotificationsPage } from './NotificationsPage.jsx';

export default [
  {
    path: '/notifications/inbox',
    element: <InboxPage />,
    roles: ['owner', 'office_staff', 'instructor', 'learner', 'guardian'],
  },
  {
    path: '/notifications',
    element: <NotificationsPage />,
    roles: ['owner'],
  },
];
