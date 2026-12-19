import BillingPage from './pages/BillingPage.jsx';

export default [
  { path: '/billing', element: <BillingPage />, roles: ['owner', 'office_staff'] },
];
