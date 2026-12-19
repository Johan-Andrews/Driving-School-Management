import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { DecorativeBackdrop, EDriveLogo } from '../../shared/ui/index.jsx';

const navModules = import.meta.glob('../../features/*/nav.js', { eager: true });
const allNavItems = Object.values(navModules).flatMap((m) => m.default || []);

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAuthScreen = location.pathname === '/login' || location.pathname === '/register';

  const visibleNav = allNavItems.filter((item) => {
    if (user?.role === 'owner') {
      if (item.path === '/' || item.label?.toLowerCase().includes('book lesson')) {
        return false;
      }
    }
    if (!item.roles || item.roles.length === 0) return true;
    return user && item.roles.includes(user.role);
  });

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  // Dedicated centered peach + crimson geometric shell for Login / Register
  if (isAuthScreen && !user) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
        <DecorativeBackdrop />
        <div className="w-full max-w-5xl rounded-[28px] bg-white edrive-hero-shadow">
          <div className="flex items-center justify-between px-6 py-5 sm:px-10">
            <Link to="/">
              <EDriveLogo size="lg" />
            </Link>
            <div className="flex items-center gap-5 text-sm font-medium text-[#666666]">
              <Link to="/" className="hidden hover:text-[#171717] sm:inline">
                Home
              </Link>
              <Link
                to="/login"
                className={`rounded-full px-5 py-1.5 text-sm font-semibold transition ${
                  location.pathname === '/login'
                    ? 'bg-[#C81035] text-white'
                    : 'text-[#171717] hover:bg-[#FCE6DC]'
                }`}
              >
                Log in
              </Link>
              <Link
                to="/register"
                className={`rounded-full px-5 py-1.5 text-sm font-semibold transition ${
                  location.pathname === '/register'
                    ? 'bg-[#C81035] text-white'
                    : 'bg-[#FCE6DC] text-[#C81035] hover:bg-[#F5CBB8]'
                }`}
              >
                Sign up
              </Link>
            </div>
          </div>
          <div className="px-6 pb-10 pt-2 sm:px-10 sm:pb-12">
            <Outlet />
          </div>
        </div>
      </div>
    );
  }

  // Main authenticated / app layout (warm off-white + crisp white cards + crimson active states)
  return (
    <div className="min-h-screen bg-[#FFFDFC] text-[#171717]">
      <header className="sticky top-0 z-30 border-b border-[#F2E9E5] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            {user && (
              <button
                type="button"
                onClick={() => setMobileOpen(!mobileOpen)}
                className="rounded-full p-2 text-[#171717] hover:bg-[#FCE6DC] md:hidden"
                aria-label="Toggle menu"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            )}
            <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-2.5">
              <EDriveLogo size="lg" />
              <span className="hidden rounded-full bg-[#FCE6DC] px-2.5 py-0.5 text-[11px] font-semibold text-[#C81035] sm:inline">
                Driving School
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <div className="hidden text-right sm:block">
                  <div className="text-sm font-semibold text-[#171717]">{user.fullName}</div>
                  <div className="text-xs capitalize text-[#666666]">{user.role.replace('_', ' ')}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FCE6DC] px-4 py-2 text-xs font-semibold text-[#C81035] transition hover:bg-[#F5CBB8]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  to="/register"
                  className="rounded-full bg-[#FCE6DC] px-4 py-2 text-sm font-semibold text-[#C81035] transition hover:bg-[#F5CBB8]"
                >
                  Sign up
                </Link>
                <Link
                  to="/login"
                  className="rounded-full bg-[#C81035] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#A30C2A]"
                >
                  Log in
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6 sm:py-8">
        {user && (
          <aside
            className={`${
              mobileOpen
                ? 'fixed inset-y-16 left-0 z-20 w-64 overflow-y-auto bg-white p-4 edrive-hero-shadow'
                : 'hidden'
            } md:block md:w-60 md:shrink-0`}
          >
            <nav className="space-y-1 rounded-2xl bg-white p-3 edrive-card-shadow">
              {visibleNav.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-[#C81035] text-white shadow-sm'
                        : 'text-[#666666] hover:bg-[#FCE6DC]/70 hover:text-[#171717]'
                    }`
                  }
                >
                  {item.icon ? <item.icon className="h-4 w-4 shrink-0" /> : null}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </aside>
        )}

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
