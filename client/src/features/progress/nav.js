import { ClipboardList, TrendingUp } from 'lucide-react';

export default [
  { label: 'Progress & Notes', path: '/progress', roles: ['owner', 'office_staff', 'instructor', 'learner', 'guardian'], icon: TrendingUp },
  { label: 'Handover', path: '/progress/handover', roles: ['owner', 'office_staff', 'instructor'], icon: ClipboardList },
];

