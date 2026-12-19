import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, PhoneCall, ShieldCheck, Star } from 'lucide-react';
import { fetchPublicCourses, fetchPublicReviews, submitPublicEnquiry } from './api.js';
import { formatRupees } from '../../shared/utils/format.js';

export function LandingPage() {
  const { data: courses = [], isLoading: loadingCourses } = useQuery({
    queryKey: ['public', 'courses'],
    queryFn: fetchPublicCourses,
  });
  const { data: reviews = [] } = useQuery({
    queryKey: ['public', 'reviews'],
    queryFn: fetchPublicReviews,
  });

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    interestedCourseId: '',
    vehicleType: 'car',
    hasLl: false,
    pickupArea: '',
    notes: '',
  });
  const [submitted, setSubmitted] = useState(null);

  const mutation = useMutation({
    mutationFn: submitPublicEnquiry,
    onSuccess: (data) => {
      setSubmitted(data);
      setForm({
        fullName: '',
        phone: '',
        email: '',
        interestedCourseId: '',
        vehicleType: 'car',
        hasLl: false,
        pickupArea: '',
        notes: '',
      });
    },
  });

  function handleSubmit(e) {
    e.preventDefault();
    mutation.mutate({
      ...form,
      interestedCourseId: form.interestedCourseId ? Number(form.interestedCourseId) : undefined,
      source: 'website',
    });
  }

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-sky-600 p-8 text-white shadow-lg sm:p-12">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide">
            <ShieldCheck className="h-4 w-4" />
            Pune’s Trusted Dual-Control Driving School
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            From First Call to Licence in Hand.
          </h1>
          <p className="mt-3 text-base text-indigo-100 sm:text-lg">
            12 dual-control cars, 6 scooters, certified women &amp; men instructors, home pick-up,
            RTO test support, and multilingual theory practice tests.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#enquiry-form"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 shadow hover:bg-indigo-50"
            >
              Book a Call / Enquire Now
            </a>
            <a
              href="#courses"
              className="rounded-xl border border-white/30 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              View Courses &amp; Fees
            </a>
          </div>
        </div>
      </section>

      {/* Courses */}
      <section id="courses">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-bold text-slate-900">Courses &amp; Fees</h2>
          <span className="text-xs text-slate-500">All course prices include 18% GST</span>
        </div>
        {loadingCourses ? (
          <div className="text-sm text-slate-500">Loading courses...</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {courses.map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold uppercase text-indigo-700">
                      {c.vehicle_type}
                    </span>
                    <span className="text-xs text-slate-400">{c.code}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">{c.name}</h3>
                  <div className="mt-2 text-2xl font-extrabold text-indigo-600">
                    {formatRupees(c.price_paise)}
                  </div>
                  <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <li>
                      • {c.lessons_included ? `${c.lessons_included} lessons` : 'Per 1-hour lesson'} (
                      {c.lesson_minutes} min)
                    </li>
                    {c.includes_pickup ? <li>• Home pick-up included</li> : null}
                    {c.includes_theory ? <li>• Road signs &amp; theory classes</li> : null}
                    {c.simulator_sessions ? <li>• {c.simulator_sessions} simulator sessions</li> : null}
                    {c.includes_licence_help ? <li>• RTO licence &amp; test-day car</li> : null}
                  </ul>
                </div>
                <a
                  href="#enquiry-form"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      interestedCourseId: String(c.id),
                      vehicleType: c.vehicle_type,
                    }))
                  }
                  className="mt-5 block rounded-xl border border-indigo-200 bg-indigo-50 py-2 text-center text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Enquire for {c.name}
                </a>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Enquiry Form + Testimonials */}
      <section className="grid gap-8 lg:grid-cols-5">
        <div
          id="enquiry-form"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3"
        >
          <div className="flex items-center gap-2">
            <PhoneCall className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">Quick Enquiry — Start Learning</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Enter your details once. We’ll call you back and never ask for them again at enrollment.
          </p>

          {submitted && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                Thank you, <strong>{submitted.learner?.full_name}</strong>! Your enquiry (#
                {submitted.enquiryId}) is saved. Learner code:{' '}
                <strong>{submitted.learner?.learner_code || 'Assigned'}</strong>.
              </div>
            </div>
          )}

          {mutation.isError && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {mutation.error.message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Rohan Kulkarni"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone Number *</label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="10-digit mobile"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Course</label>
              <select
                value={form.interestedCourseId}
                onChange={(e) => setForm({ ...form, interestedCourseId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select a course...</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatRupees(c.price_paise)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Pick-up Area (Pune)</label>
              <input
                type="text"
                value={form.pickupArea}
                onChange={(e) => setForm({ ...form, pickupArea: e.target.value })}
                placeholder="Kothrud, Baner, Wakad..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                id="hasLl"
                type="checkbox"
                checked={form.hasLl}
                onChange={(e) => setForm({ ...form, hasLl: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <label htmlFor="hasLl" className="text-sm text-slate-700">
                I already have a Learner’s Licence (LL)
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Notes / Preferred Timing</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Morning 7 AM slot, prefer female instructor..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={mutation.isPending}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {mutation.isPending ? 'Submitting...' : 'Submit Enquiry'}
              </button>
            </div>
          </form>
        </div>

        {/* Public Reviews */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="text-lg font-bold text-slate-900">Learner Reviews</h2>
          <div className="mt-4 space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No public reviews yet.</p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-800">{r.learner_name}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {r.rating}/5
                    </span>
                  </div>
                  {r.course_name && (
                    <div className="text-xs text-indigo-600">{r.course_name}</div>
                  )}
                  <p className="mt-1.5 text-sm text-slate-600">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
