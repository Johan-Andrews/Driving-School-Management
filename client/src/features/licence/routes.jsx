import { LicencePage } from './LicencePage.jsx';

export default [
  { path: '/licence', element: <LicencePage />, roles: ['owner', 'office_staff', 'instructor'] },
];
