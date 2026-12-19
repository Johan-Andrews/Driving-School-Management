import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layout/AppLayout.jsx';
import { ProtectedRoute } from './auth/ProtectedRoute.jsx';
import { LoginPage } from '../features/auth/LoginPage.jsx';
import { HomePage } from './pages/HomePage.jsx';

const routeModules = import.meta.glob('../features/*/routes.jsx', { eager: true });
// Keep `/` rendered by E-Drive HomePage (leaves Member D's public-site file untouched)
const featureRoutes = Object.values(routeModules)
  .flatMap((m) => m.default || [])
  .filter((r) => r.path !== '/');

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route element={<AppLayout />}>
          <Route path="/login" element={<LoginPage />} />
          {featureRoutes.map((r) => (
            <Route
              key={r.path}
              path={r.path}
              element={
                r.roles && r.roles.length > 0 ? (
                  <ProtectedRoute roles={r.roles}>{r.element}</ProtectedRoute>
                ) : (
                  r.element
                )
              }
            />
          ))}
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
