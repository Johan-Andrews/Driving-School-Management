import { BookOpenCheck, FileQuestion } from 'lucide-react';

export default [
  { label: 'Practice Test', path: '/theory/practice', roles: ['learner'], icon: BookOpenCheck },
  { label: 'Question Bank', path: '/theory/admin', roles: ['owner', 'office_staff', 'instructor'], icon: FileQuestion },
];
