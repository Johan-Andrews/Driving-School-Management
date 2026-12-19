import { BookOpen, CalendarClock, LayoutGrid } from 'lucide-react';

export default [
  { label: 'Book Lesson', path: '/scheduling/book', roles: ['owner', 'office_staff', 'learner'], icon: CalendarClock },
  { label: 'Daily Board', path: '/scheduling/board', roles: ['owner', 'office_staff', 'instructor'], icon: LayoutGrid },
  { label: 'Classes & Sims', path: '/scheduling/classes', roles: ['owner', 'office_staff', 'instructor', 'learner'], icon: BookOpen },
];

