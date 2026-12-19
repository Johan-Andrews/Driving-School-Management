import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/auth/AuthContext.jsx';

const DEMO_ACCOUNTS = [
  { label: 'Owner (Rajesh)', identifier: 'owner@firstgear.in', dest: '/reports' },
  { label: 'Office Staff (Sneha)', identifier: 'office@firstgear.in', dest: '/reports' },
  { label: 'Learner (Aarav)', identifier: 'aarav@example.com', dest: '/portal' },
  { label: 'Guardian (Suresh)', identifier: 'suresh.parent@example.com', dest: '/portal' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(identifier, password);
      if (user.role === 'learner' || user.role === 'guardian') navigate('/portal');
      else navigate('/reports');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(acc) {
    setError('');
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

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">Sign in to FirstGear</h1>
      <p className="mt-1 text-sm text-slate-500">Use your email or phone number.</p>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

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
      </form>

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
