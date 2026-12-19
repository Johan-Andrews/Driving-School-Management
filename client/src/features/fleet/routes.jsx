import FleetPage from './pages/FleetPage.jsx';

export default [
  { path: '/fleet', element: <FleetPage />, roles: ['owner', 'office_staff', 'instructor'] },
];
