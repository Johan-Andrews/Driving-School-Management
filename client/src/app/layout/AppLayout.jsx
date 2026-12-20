import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUp, Home, LogOut, Menu, Plus, Search, User, X } from 'lucide-react';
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
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [fabOpen, setFabOpen] = useState(false);
  const progressRef = useRef(null);
  const searchWrapRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    let rafId = 0;
    function updateBar() {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const pct = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
      if (progressRef.current) {
        progressRef.current.style.width = `${pct}%`;
      }
      rafId = 0;
    }
    function onScroll() {
      if (!rafId) rafId = window.requestAnimationFrame(updateBar);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    updateBar();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [location.pathname]);

  useEffect(() => {
    if (globalSearchOpen) {
      searchInputRef.current?.focus();
    }
  }, [globalSearchOpen]);

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen(true);
      } else if (e.key === 'Escape') {
        setGlobalSearchOpen(false);
        setFabOpen(false);
      }
    }
    function onClickOutside(e) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setGlobalSearchOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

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
        <div className="edrive-modal-pop w-full max-w-5xl rounded-[28px] bg-white edrive-hero-shadow">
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
          <div key={location.pathname} className="edrive-route-enter px-6 pb-10 pt-2 sm:px-10 sm:pb-12">
            <Outlet />
          </div>
        </div>
      </div>
    );
  }

  // Main authenticated / app layout
  return (
    <div className="min-h-screen bg-[#FFFDFC] text-[#171717]">
      {/* Top Scroll Progress Bar */}
      <div
        ref={progressRef}
        className="pointer-events-none fixed left-0 top-0 z-50 h-[3px] w-0 bg-gradient-to-r from-[#C81035] to-[#F4A27E] transition-[width] duration-75"
        aria-hidden="true"
      />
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
                {/* Animated Expanding Pill Search (All Dashboards) */}
                <div ref={searchWrapRef} className="relative">
                  <div
                    className={`edrive-search-pill flex h-10 items-center overflow-hidden rounded-full border bg-white ${
                      globalSearchOpen || globalQuery
                        ? 'w-52 border-[#C81035]/40 pr-2.5 shadow-md ring-2 ring-[#C81035]/10 sm:w-72'
                        : 'w-10 border-[#E8DAD4] shadow-sm hover:border-[#C81035] hover:shadow-md'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setGlobalSearchOpen((v) => !v)}
                      className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#666666] transition-transform duration-200 hover:scale-110 hover:text-[#C81035]"
                      aria-label="Search dashboard"
                      title="Search pages (Ctrl+K)"
                    >
                      <Search className="h-4 w-4" />
                    </button>
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={globalQuery}
                      onChange={(e) => setGlobalQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const q = globalQuery.trim().toLowerCase();
                          const first = visibleNav.find((item) =>
                            item.label.toLowerCase().includes(q)
                          );
                          if (first) {
                            navigate(first.path);
                            setGlobalSearchOpen(false);
                            setGlobalQuery('');
                          }
                        }
                      }}
                      placeholder="Search pages..."
                      tabIndex={globalSearchOpen ? 0 : -1}
                      className={`w-full bg-transparent text-sm text-[#171717] placeholder:text-[#999999] focus:outline-none transition-opacity duration-200 ${
                        globalSearchOpen ? 'opacity-100 pl-1 pr-5' : 'pointer-events-none w-0 opacity-0'
                      }`}
                    />
                    {globalQuery && globalSearchOpen && (
                      <button
                        type="button"
                        onClick={() => setGlobalQuery('')}
                        className="cursor-pointer rounded-full p-0.5 text-[#888888] transition hover:bg-[#FCE6DC] hover:text-[#C81035]"
                        aria-label="Clear dashboard search"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {globalSearchOpen && (
                    <div className="edrive-modal-pop absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl border border-[#F2E9E5] bg-white p-1.5 edrive-hero-shadow sm:w-72">
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#888888]">
                        Quick Navigate
                      </div>
                      <div className="max-h-64 overflow-y-auto">
                        {visibleNav
                          .filter((item) =>
                            !globalQuery.trim() ||
                            item.label.toLowerCase().includes(globalQuery.trim().toLowerCase())
                          )
                          .map((item) => (
                            <button
                              key={item.path}
                              type="button"
                              onClick={() => {
                                navigate(item.path);
                                setGlobalSearchOpen(false);
                                setGlobalQuery('');
                              }}
                              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#171717] transition hover:bg-[#FCE6DC]/60 hover:text-[#C81035]"
                            >
                              {item.icon && <item.icon className="h-4 w-4 shrink-0 text-[#C81035]" />}
                              <span>{item.label}</span>
                            </button>
                          ))}
                        {(!globalQuery.trim() || 'my profile'.includes(globalQuery.trim().toLowerCase())) && (
                          <button
                            type="button"
                            onClick={() => {
                              setGlobalSearchOpen(false);
                              setGlobalQuery('');
                              openProfileModal();
                            }}
                            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#171717] transition hover:bg-[#FCE6DC]/60 hover:text-[#C81035]"
                          >
                            <User className="h-4 w-4 shrink-0 text-[#C81035]" />
                            <span>My Profile</span>
                          </button>
                        )}
                        {visibleNav.filter((item) =>
                          item.label.toLowerCase().includes(globalQuery.trim().toLowerCase())
                        ).length === 0 &&
                          globalQuery.trim() &&
                          !'my profile'.includes(globalQuery.trim().toLowerCase()) && (
                            <div className="px-3 py-3 text-center text-xs text-[#666666]">
                              No matching dashboard pages
                            </div>
                          )}
                      </div>
                    </div>
                  )}
                </div>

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
                {/* From Uiverse.io by vinodjangid07 - https://uiverse.io/vinodjangid07/thin-duck-22
                    MIT License, Copyright (c) vinodjangid07 (Vinod Jangid) */}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="uiverse-logout-btn"
                  aria-label="Logout"
                  title="Logout"
                >
                  <div className="uiverse-logout-sign">
                    <svg viewBox="0 0 512 512">
                      <path d="M377.9 105.9L500.7 228.7c7.2 7.2 11.3 17.1 11.3 27.3s-4.1 20.1-11.3 27.3L377.9 406.1c-6.4 6.4-15 9.9-24 9.9c-18.7 0-33.9-15.2-33.9-33.9l0-62.1-128 0c-17.7 0-32-14.3-32-32l0-64c0-17.7 14.3-32 32-32l128 0 0-62.1c0-18.7 15.2-33.9 33.9-33.9c9 0 17.6 3.6 24 9.9zM160 96L96 96c-17.7 0-32 14.3-32 32l0 256c0 17.7 14.3 32 32 32l64 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-64 0c-53 0-96-43-96-96L0 128C0 75 43 32 96 32l64 0c17.7 0 32 14.3 32 32s-14.3 32-32 32z" />
                    </svg>
                  </div>
                  <div className="uiverse-logout-text">Logout</div>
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
                    `group flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-all duration-200 ${
                      isActive
                        ? 'bg-[#C81035] text-white shadow-sm'
                        : 'text-[#666666] hover:translate-x-1 hover:bg-[#FCE6DC]/70 hover:text-[#171717]'
                    }`
                  }
                >
                  {item.icon ? <item.icon className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" /> : null}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </aside>
        )}

        <main key={location.pathname} className="edrive-route-enter min-w-0 flex-1">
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

      {/* Vertical Floating Quick-Action Toolbar (All Dashboards) */}
      {user && (
        <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2.5">
          {fabOpen && (
            <div className="flex flex-col items-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  setFabOpen(false);
                }}
                style={{ animationDelay: '90ms' }}
                className="edrive-fab-item group flex cursor-pointer items-center gap-2"
                aria-label="Scroll to top"
              >
                <span className="rounded-full bg-[#171717] px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                  Top
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8DAD4] bg-white text-[#171717] shadow-md transition hover:scale-110 hover:border-[#C81035] hover:text-[#C81035]">
                  <ArrowUp className="h-4 w-4" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  openProfileModal();
                }}
                style={{ animationDelay: '60ms' }}
                className="edrive-fab-item group flex cursor-pointer items-center gap-2"
                aria-label="Open profile"
              >
                <span className="rounded-full bg-[#171717] px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                  Profile
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8DAD4] bg-white text-[#171717] shadow-md transition hover:scale-110 hover:border-[#C81035] hover:text-[#C81035]">
                  <User className="h-4 w-4" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  setGlobalSearchOpen(true);
                }}
                style={{ animationDelay: '30ms' }}
                className="edrive-fab-item group flex cursor-pointer items-center gap-2"
                aria-label="Quick search"
              >
                <span className="rounded-full bg-[#171717] px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                  Search
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8DAD4] bg-white text-[#171717] shadow-md transition hover:scale-110 hover:border-[#C81035] hover:text-[#C81035]">
                  <Search className="h-4 w-4" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  navigate('/dashboard');
                }}
                style={{ animationDelay: '0ms' }}
                className="edrive-fab-item group flex cursor-pointer items-center gap-2"
                aria-label="Dashboard home"
              >
                <span className="rounded-full bg-[#171717] px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                  Dashboard
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8DAD4] bg-white text-[#171717] shadow-md transition hover:scale-110 hover:border-[#C81035] hover:text-[#C81035]">
                  <Home className="h-4 w-4" />
                </span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setFabOpen((v) => !v)}
            className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[#C81035] text-white edrive-hero-shadow transition-all duration-200 hover:scale-110 hover:bg-[#A30C2A] active:scale-95"
            aria-label={fabOpen ? 'Close quick toolbar' : 'Open quick toolbar'}
            title="Quick Actions"
          >
            <Plus className={`h-5 w-5 transition-transform duration-300 ${fabOpen ? 'rotate-45' : 'rotate-0'}`} />
          </button>
        </div>
      )}
    </div>
  );
}
