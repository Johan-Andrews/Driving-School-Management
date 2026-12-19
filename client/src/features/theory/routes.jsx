import { PracticeTestPage } from './PracticeTestPage.jsx';
import { QuestionBankPage } from './QuestionBankPage.jsx';

export default [
  { path: '/theory/practice', element: <PracticeTestPage />, roles: ['learner'] },
  { path: '/theory/admin', element: <QuestionBankPage />, roles: ['owner', 'office_staff', 'instructor'] },
];
