import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layout/AppLayout.jsx';
import { ProtectedRoute } from './auth/ProtectedRoute.jsx';
import { LoginPage } from '../features/auth/LoginPage.jsx';

const routeModules = import.meta.glob('../features/*/routes.jsx', { eager: true });
const featureRoutes = Object.values(routeModules).flatMap((m) => m.default || []);

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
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
