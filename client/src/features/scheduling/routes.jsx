import { BookLessonPage } from './pages/BookLessonPage.jsx';
import { DailyBoardPage } from './pages/DailyBoardPage.jsx';
import { ClassesAndSimPage } from './pages/ClassesAndSimPage.jsx';

export default [
  { path: '/scheduling/book', element: <BookLessonPage />, roles: ['owner', 'office_staff', 'learner'] },
  { path: '/scheduling/board', element: <DailyBoardPage />, roles: ['owner', 'office_staff', 'instructor'] },
  { path: '/scheduling/classes', element: <ClassesAndSimPage />, roles: ['owner', 'office_staff', 'instructor', 'learner'] },
];

