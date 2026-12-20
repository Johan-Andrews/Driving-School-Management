import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../app/auth/AuthContext.jsx';
import { apiFetch } from '../../app/api/http.js';
import { inputClass } from '../../shared/ui/index.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      await login(identifier, password);
      navigate('/dashboard');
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
    <div className="grid items-center gap-8 lg:grid-cols-12">
      <div className="edrive-slide-in-left mx-auto w-full max-w-md lg:col-span-5">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#171717]">Sign in</h1>
        <p className="mt-2 text-sm text-[#666666]">
          Access your FirstGear dashboard using your email or phone number.
        </p>

        {error && (
          <div className="edrive-shake mt-4 rounded-2xl border border-[#F3C5CE] bg-[#FDE8EC] px-4 py-2.5 text-sm font-medium text-[#A30C2A]">
            {error}
          </div>
        )}
        {info && (
          <div className="edrive-pop-in mt-4 rounded-2xl border border-[#B7E4C7] bg-[#E9F7EF] px-4 py-2.5 text-sm font-medium text-[#1D6F42]">
            {info}
          </div>
        )}

        {!showReset ? (
          <form onSubmit={handleSubmit} className="edrive-stagger mt-6 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[#171717]">Email or Phone</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or 98XXXXXXXX"
                className={`${inputClass} mt-1.5`}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#171717]">Password</label>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#666666] hover:text-[#171717]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="edrive-btn-shine w-full cursor-pointer rounded-full bg-[#C81035] py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#A30C2A] hover:shadow-md active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Log in'}
            </button>
            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowReset(true);
                  setError('');
                  setInfo('');
                }}
                className="font-semibold text-[#C81035] hover:underline"
              >
                Forgot password?
              </button>
              <Link to="/register" className="font-semibold text-[#C81035] hover:underline">
                Create learner account
              </Link>
            </div>
          </form>
        ) : (
          <div className="mt-6 space-y-4">
            <form onSubmit={handleForgot} className="space-y-2">
              <label className="block text-sm font-semibold text-[#171717]">Email or Phone</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={resetId}
                  onChange={(e) => setResetId(e.target.value)}
                  placeholder="you@example.com"
                  className={inputClass}
                />
                <button
                  type="submit"
                  className="shrink-0 cursor-pointer rounded-full bg-[#FCE6DC] px-4 py-2 text-xs font-semibold text-[#C81035] hover:bg-[#F5CBB8]"
                >
                  Request
                </button>
              </div>
            </form>

            {resetToken && (
              <form onSubmit={handleReset} className="space-y-3 border-t border-[#F2E9E5] pt-4">
                <div>
                  <label className="block text-xs font-semibold text-[#666666]">Reset Token (dev stub)</label>
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className={`${inputClass} mt-1 font-mono text-xs`}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#171717]">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={`${inputClass} mt-1`}
                  />
                </div>
                <button
                  type="submit"
                  className="w-full cursor-pointer rounded-full bg-[#C81035] py-2.5 text-sm font-semibold text-white hover:bg-[#A30C2A]"
                >
                  Reset Password
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => setShowReset(false)}
              className="block w-full text-center text-xs font-semibold text-[#666666] hover:text-[#171717]"
            >
              Back to sign in
            </button>
          </div>
        )}
      </div>

      <div className="edrive-slide-in-right hidden items-center justify-center lg:col-span-7 lg:flex">
        <img
          src="/edrive-hero.jpg"
          alt="FirstGear Driving School illustration"
          className="edrive-float-gentle w-full max-w-xl object-contain mix-blend-multiply"
        />
      </div>
    </div>
  );
}
