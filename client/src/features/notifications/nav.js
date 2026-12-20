import { Bell } from 'lucide-react';

export default [
  {
    label: 'Notifications',
    path: '/notifications/inbox',
    roles: ['owner', 'office_staff', 'instructor', 'learner', 'guardian'],
    icon: Bell,
  },
];
