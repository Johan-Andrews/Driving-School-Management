import { LearnersPage } from './LearnersPage.jsx';
import { LearnerDetailPage } from './LearnerDetailPage.jsx';

export default [
  { path: '/learners', element: <LearnersPage />, roles: ['owner', 'office_staff', 'instructor'] },
  { path: '/learners/:id', element: <LearnerDetailPage />, roles: ['owner', 'office_staff', 'instructor', 'learner', 'guardian'] },
];
