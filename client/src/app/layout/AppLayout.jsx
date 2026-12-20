import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, User, X } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx';
import {
  Badge,
  Button,
  DecorativeBackdrop,
  EDriveLogo,
  ErrorBanner,
  Field,
  LoadingSpinner,
  Modal,
  inputClass,
} from '../../shared/ui/index.jsx';
import { formatDateIST } from '../../shared/utils/format.js';
import { NotificationBell } from '../../features/notifications/NotificationBell.jsx';

const navModules = import.meta.glob('../../features/*/nav.js', { eager: true });
const allNavItems = Object.values(navModules).flatMap((m) => m.default || []);

export function AppLayout() {
  const { user, updateProfile, logout } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const [profileOpen, setProfileOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', area: '', pickupAddress: '' });
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  const isAuthScreen = location.pathname === '/login' || location.pathname === '/register';

  const { data: profile, isLoading: loadingProfile } = useQuery({
    queryKey: ['auth', 'profile'],
    queryFn: () => apiFetch('/auth/profile'),
    enabled: Boolean(user && profileOpen),
  });

  const saveProfileMut = useMutation({
    mutationFn: updateProfile,
    onSuccess: (res) => {
      qc.setQueryData(['auth', 'profile'], res.profile);
      setEditing(false);
      setProfileError('');
      setProfileSuccess('Profile updated.');
    },
    onError: (err) => setProfileError(err.message),
  });

  const visibleNav = allNavItems
    .filter((item) => {
      if ((user?.role === 'owner' || user?.role === 'office_staff') && item.path === '/') {
        return false;
      }
      if (user?.role === 'owner' && item.label?.toLowerCase().includes('book lesson')) {
        return false;
      }
      if (!item.roles || item.roles.length === 0) return true;
      return user && item.roles.includes(user.role);
    })
    .sort((a, b) => {
      const rank = (item) => {
        if (user?.role === 'office_staff' && item.path === '/instructors') return -10;
        if (item.path === '/users') return -10;
        if (item.path === '/audit') return 10;
        return 0;
      };
      return rank(a) - rank(b);
    });

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  function openProfileModal() {
    setProfileOpen(true);
    setEditing(false);
    setProfileError('');
    setProfileSuccess('');
  }

  function startEditing() {
    const p = profile || {};
    setForm({
      fullName: p.full_name || user?.fullName || '',
      email: p.email || user?.email || '',
      phone: p.phone || user?.phone || '',
      area: p.learner?.area || '',
      pickupAddress: p.learner?.pickup_address || '',
    });
    setProfileError('');
    setProfileSuccess('');
    setEditing(true);
  }

  function handleSaveProfile(e) {
    e.preventDefault();
    setProfileError('');
    saveProfileMut.mutate({
      fullName: form.fullName,
      email: form.email || null,
      phone: form.phone || null,
      ...(user?.role === 'learner'
        ? { area: form.area || null, pickupAddress: form.pickupAddress || null }
        : {}),
    });
  }

  const initials = (user?.fullName || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('');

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

  // Main authenticated / app layout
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

          <div className="flex items-center gap-2.5 sm:gap-3">
            {user ? (
              <>
                <NotificationBell />
                <button
                  type="button"
                  onClick={openProfileModal}
                  className="group flex cursor-pointer items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 transition hover:bg-[#FCE6DC]/60"
                  title="View & edit profile"
                  aria-label="Open profile"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C81035] text-xs font-bold text-white shadow-sm transition group-hover:bg-[#A30C2A]">
                    {initials || <User className="h-4 w-4" />}
                  </span>
                  <div className="hidden text-left sm:block">
                    <div className="text-sm font-semibold text-[#171717]">{user.fullName}</div>
                    <div className="text-xs capitalize text-[#666666]">{user.role.replace('_', ' ')}</div>
                  </div>
                </button>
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

      {/* Top-Right Profile Modal */}
      <Modal open={profileOpen} onClose={() => setProfileOpen(false)} title="My Profile">
        <ErrorBanner error={profileError} />
        {profileSuccess && (
          <div className="mb-4 rounded-2xl border border-[#B7E4C7] bg-[#E9F7EF] px-4 py-2.5 text-sm font-medium text-[#1D6F42]">
            {profileSuccess}
          </div>
        )}
        {loadingProfile ? (
          <LoadingSpinner label="Loading profile..." />
        ) : !editing ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 rounded-2xl bg-[#FCE6DC]/45 p-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#C81035] text-base font-extrabold text-white">
                {initials || <User className="h-5 w-5" />}
              </span>
              <div>
                <div className="text-base font-bold text-[#171717]">{profile?.full_name || user?.fullName}</div>
                <Badge color="crimson" className="mt-1 capitalize">
                  {(profile?.role || user?.role || '').replace('_', ' ')}
                </Badge>
              </div>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-[#F2E9E5] p-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[#666666]">Email</span>
                <span className="font-semibold text-[#171717]">{profile?.email || user?.email || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#666666]">Phone</span>
                <span className="font-semibold text-[#171717]">{profile?.phone || user?.phone || '—'}</span>
              </div>
              {profile?.learner && (
                <>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#666666]">Learner Code</span>
                    <span className="font-semibold text-[#171717]">{profile.learner.learner_code}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#666666]">Area</span>
                    <span className="font-semibold text-[#171717]">{profile.learner.area || '—'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#666666]">Pick-up Address</span>
                    <span className="font-semibold text-[#171717]">{profile.learner.pickup_address || '—'}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-[#666666]">Last Login</span>
                <span className="text-xs font-medium text-[#666666]">{formatDateIST(profile?.last_login_at)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setProfileOpen(false)}>
                Close
              </Button>
              <Button onClick={startEditing}>Edit Basic Info</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <Field label="Full Name" required>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Email" hint="Email or phone required">
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className={inputClass}
                />
              </Field>
              <Field label="Phone">
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className={inputClass}
                />
              </Field>
            </div>
            {user?.role === 'learner' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Area">
                  <input
                    type="text"
                    value={form.area}
                    onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Pick-up Address">
                  <input
                    type="text"
                    value={form.pickupAddress}
                    onChange={(e) => setForm((f) => ({ ...f, pickupAddress: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveProfileMut.isPending}>
                {saveProfileMut.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
