import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/auth/AuthContext.jsx';
import { apiFetch } from '../../app/api/http.js';

const DEMO_ACCOUNTS = [
  { label: 'Owner (Rajesh)', identifier: 'owner@firstgear.in', dest: '/reports' },
  { label: 'Office Staff (Sneha)', identifier: 'office@firstgear.in', dest: '/enquiries' },
  { label: 'Learner (Aarav)', identifier: 'aarav@example.com', dest: '/portal' },
  { label: 'Guardian (Suresh)', identifier: 'suresh.parent@example.com', dest: '/portal' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const [showReset, setShowReset] = useState(false);
  const [resetId, setResetId] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const user = await login(identifier, password);
      if (user.role === 'learner' || user.role === 'guardian') navigate('/portal');
      else if (user.role === 'office_staff') navigate('/enquiries');
      else navigate('/reports');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(acc) {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await login(acc.identifier, 'FirstGear@123');
      navigate(acc.dest);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    try {
      const res = await apiFetch('/auth/forgot-password', { method: 'POST', body: { identifier: resetId } });
      setInfo(res.message);
      if (res.devResetToken) setResetToken(res.devResetToken);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    try {
      await apiFetch('/auth/reset-password', { method: 'POST', body: { token: resetToken, newPassword } });
      setInfo('Password reset successfully. You can sign in now.');
      setShowReset(false);
      setResetToken('');
      setNewPassword('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">Sign in to FirstGear</h1>
      <p className="mt-1 text-sm text-slate-500">Use your email or phone number.</p>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {info && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {info}
        </div>
      )}

      {!showReset ? (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Email or Phone</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="owner@firstgear.in or 9822000001"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowReset(true);
              setError('');
              setInfo('');
            }}
            className="block w-full text-center text-xs font-medium text-indigo-600 hover:underline"
          >
            Forgot password?
          </button>
        </form>
      ) : (
        <div className="mt-5 space-y-4">
          <form onSubmit={handleForgot} className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Email or Phone</label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={resetId}
                onChange={(e) => setResetId(e.target.value)}
                placeholder="owner@firstgear.in"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Request
              </button>
            </div>
          </form>

          {resetToken && (
            <form onSubmit={handleReset} className="space-y-3 border-t border-slate-200 pt-3">
              <div>
                <label className="block text-xs font-medium text-slate-600">Reset Token (dev stub)</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Reset Password
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => setShowReset(false)}
            className="block w-full text-center text-xs font-medium text-slate-500 hover:underline"
          >
            Back to sign in
          </button>
        </div>
      )}

      <div className="mt-6 border-t border-slate-200 pt-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Quick Demo Login (Password: FirstGear@123)
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.identifier}
              type="button"
              disabled={loading}
              onClick={() => quickLogin(acc)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {acc.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
