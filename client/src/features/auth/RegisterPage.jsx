import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/auth/AuthContext.jsx';
import { inputClass } from '../../shared/ui/index.jsx';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    area: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!form.email.trim() && !form.phone.trim()) {
      setError('Please provide at least an email address or phone number.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        area: form.area.trim() || null,
        password: form.password,
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid items-center gap-8 lg:grid-cols-12">
      <div className="edrive-slide-in-left mx-auto w-full max-w-md lg:col-span-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#171717]">Create Account</h1>
        <p className="mt-2 text-sm text-[#666666]">
          Learner self-registration to track lessons, practice tests, fees, and licence status.
        </p>

        <div className="mt-4 rounded-2xl bg-[#FCE6DC]/65 px-4 py-2.5 text-xs text-[#666666]">
          Office staff, instructors, and owners cannot self-register. Use{' '}
          <Link to="/login" className="font-semibold text-[#C81035] hover:underline">
            Log in
          </Link>{' '}
          with your provided account.
        </div>

        {error && (
          <div className="edrive-shake mt-4 rounded-2xl border border-[#F3C5CE] bg-[#FDE8EC] px-4 py-2.5 text-sm font-medium text-[#A30C2A]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="edrive-stagger mt-5 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-[#171717]">
              Full Name <span className="text-[#C81035]">*</span>
            </label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="e.g. Riya Kulkarni"
              className={`${inputClass} mt-1.5`}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-[#171717]">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="you@example.com"
                className={`${inputClass} mt-1.5`}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#171717]">Phone</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="98XXXXXXXX"
                className={`${inputClass} mt-1.5`}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#171717]">Area (Optional)</label>
            <input
              type="text"
              value={form.area}
              onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
              placeholder="e.g. Kothrud, Pune"
              className={`${inputClass} mt-1.5`}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-[#171717]">
                Password <span className="text-[#C81035]">*</span>
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="Min. 8 characters"
                className={`${inputClass} mt-1.5`}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#171717]">
                Confirm Password <span className="text-[#C81035]">*</span>
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={form.confirmPassword}
                onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                placeholder="Repeat password"
                className={`${inputClass} mt-1.5`}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="edrive-btn-shine w-full cursor-pointer rounded-full bg-[#C81035] py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#A30C2A] hover:shadow-md active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? 'Creating account...' : 'Create Learner Account'}
          </button>

          <p className="text-center text-xs text-[#666666]">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#C81035] hover:underline">
              Log in
            </Link>
          </p>
        </form>
      </div>

      <div className="edrive-slide-in-right hidden items-center justify-center lg:col-span-6 lg:flex">
        <img
          src="/edrive-hero.jpg"
          alt="FirstGear Driving School illustration"
          className="edrive-float-gentle w-full max-w-lg object-contain mix-blend-multiply"
        />
      </div>
    </div>
  );
}
