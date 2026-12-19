import { LayoutDashboard } from 'lucide-react';

export default [
  {
    label: 'Dashboard',
    path: '/dashboard',
    roles: ['owner', 'office_staff', 'instructor', 'learner', 'guardian'],
    icon: LayoutDashboard,
  },
];
