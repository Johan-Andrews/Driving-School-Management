import { UserCheck, UserCog } from 'lucide-react';

export default [
  { label: 'Instructors', path: '/instructors', roles: ['owner', 'office_staff'], icon: UserCheck },
  { label: 'Users', path: '/users', roles: ['owner'], icon: UserCog },
];
