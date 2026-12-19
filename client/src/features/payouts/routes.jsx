import PayoutsPage from './pages/PayoutsPage.jsx';

export default [
  { path: '/payouts', element: <PayoutsPage />, roles: ['owner', 'office_staff'] },
];
