import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, PhoneCall, ShieldCheck, Star } from 'lucide-react';
import { apiFetch } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Badge, Button, EDriveLogo, Field, Reveal, inputClass } from '../../shared/ui/index.jsx';
import { formatRupees } from '../../shared/utils/format.js';

const fetchPublicCourses = () => apiFetch('/enquiries/courses');
const fetchPublicReviews = () => apiFetch('/reviews/public');
const submitPublicEnquiry = (payload) => apiFetch('/enquiries/public', { method: 'POST', body: payload });

export function HomePage() {
  const { user } = useAuth();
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
  const progressRef = useRef(null);
  const heroImgRef = useRef(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    function updateScroll() {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const pct = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
      if (progressRef.current) {
        progressRef.current.style.width = `${pct}%`;
      }
      if (!reduced && heroImgRef.current) {
        const y = Math.min(window.scrollY, 500);
        heroImgRef.current.style.transform = `translate3d(0, ${Math.round(y * 0.08)}px, 0)`;
      }
      rafId = 0;
    }
    function onScroll() {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    updateScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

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
    <div className="min-h-screen bg-[#FFFFFF] text-[#171717]">
      {/* Top Scroll Progress Bar */}
      <div
        ref={progressRef}
        className="pointer-events-none fixed left-0 top-0 z-50 h-[3px] w-0 bg-gradient-to-r from-[#C81035] to-[#F4A27E] transition-[width] duration-75"
        aria-hidden="true"
      />
      {/* Seamless Full-Width Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#F2E9E5] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8 sm:py-5">
          <Link to="/">
            <EDriveLogo size="lg" />
          </Link>

          <nav className="flex flex-wrap items-center gap-5 text-sm font-medium text-[#171717] sm:gap-8">
            <a href="#how-it-works" className="font-semibold transition hover:text-[#C81035]">
              How it works
            </a>
            <a href="#courses" className="text-[#666666] transition hover:text-[#171717]">
              About Us
            </a>
            <a href="#contact" className="text-[#666666] transition hover:text-[#171717]">
              Contact
            </a>
            {user ? (
              <Link
                to="/dashboard"
                className="rounded-full bg-[#C81035] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#A30C2A]"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="rounded-full bg-[#C81035] px-6 py-2 text-sm font-semibold text-white transition hover:bg-[#A30C2A]"
              >
                Log in
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Open Full-Width Hero Section */}
      <section className="relative overflow-hidden bg-white">
        <div className="mx-auto max-w-7xl px-5 pb-10 pt-10 sm:px-8 sm:pt-14 lg:min-h-[540px] lg:pb-0 lg:pt-16">
          <div className="edrive-stagger relative z-10 max-w-md lg:pb-36">
            <h1 className="text-4xl font-extrabold leading-[1.06] tracking-tight text-[#171717] sm:text-5xl lg:text-[64px]">
              Driving School
            </h1>
            <p className="mt-5 max-w-sm text-base leading-relaxed text-[#666666]">
              Learn safely in dual-control cars and scooters with certified instructors, home pick-up,
              and guided licence support from day one.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#contact"
                className="edrive-btn-shine rounded-full bg-[#C81035] px-7 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#A30C2A] hover:shadow-md active:scale-[0.98]"
              >
                Get Lessons
              </a>
              {!user && (
                <Link
                  to="/register"
                  className="rounded-full bg-[#FCE6DC] px-6 py-3 text-sm font-semibold text-[#C81035] transition hover:bg-[#F5CBB8]"
                >
                  Create Account
                </Link>
              )}
            </div>
          </div>

          <div
            ref={heroImgRef}
            className="mt-6 flex justify-end will-change-transform lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-0 lg:mt-0 lg:mx-auto lg:max-w-7xl lg:px-8"
          >
            <div className="relative w-full overflow-hidden lg:max-h-[500px] lg:w-auto lg:max-w-[90%]">
              {/* Static Background: Crimson circle, steering sign, ground line & background cones */}
              <img
                src="/edrive-hero-bg.png"
                alt="FirstGear hatchback car with safety cones and steering wheel road sign"
                className="block h-auto w-full object-contain object-bottom mix-blend-multiply lg:max-h-[500px] lg:w-auto"
              />

              {/* Animated Car Layer (drives right-to-left & back with suspension bounce & spinning wheels) */}
              <div
                className="edrive-car-drive pointer-events-none absolute"
                style={{ left: '35.34%', top: '48.81%', width: '47.40%', height: '36.38%' }}
              >
                <div className="edrive-car-bounce relative h-full w-full">
                  <img
                    src="/edrive-hero-car.png"
                    alt=""
                    aria-hidden="true"
                    className="block h-full w-full object-contain"
                  />
                  {/* Front Rotating Alloy Rim */}
                  <div
                    className="absolute overflow-hidden rounded-full"
                    style={{ left: '48.04%', top: '64.07%', width: '8.32%', height: '28.81%' }}
                  >
                    <img
                      src="/edrive-hero-wheel-front.png"
                      alt=""
                      aria-hidden="true"
                      className="edrive-wheel-spin block h-full w-full object-cover"
                    />
                  </div>
                  {/* Rear Rotating Alloy Rim */}
                  <div
                    className="absolute overflow-hidden rounded-full"
                    style={{ left: '89.64%', top: '63.05%', width: '6.44%', height: '24.75%' }}
                  >
                    <img
                      src="/edrive-hero-wheel-rear.png"
                      alt=""
                      aria-hidden="true"
                      className="edrive-wheel-spin block h-full w-full object-cover"
                    />
                  </div>
                </div>
              </div>

              {/* Foreground Cone (car passes behind it) */}
              <img
                src="/edrive-hero-cone.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-contain object-bottom"
              />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — Soft Peach Full-Bleed Band */}
      <section id="how-it-works" className="bg-[#FCE6DC]/45 py-16 sm:py-20">
        <Reveal className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Badge color="crimson">Simple 3-Step Process</Badge>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#171717] sm:text-3xl">
                From First Call to Licence in Hand
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C81035]">
              <ShieldCheck className="h-4 w-4" /> Dual-control cars &amp; certified instructors
            </span>
          </div>

          <div className="edrive-stagger grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Enquire & Choose a Course',
                desc: 'Share your details once online, by call, or walk-in. Pick a scooter, car, or car + licence package.',
              },
              {
                step: '02',
                title: 'Learn with Flexible Slots',
                desc: 'Train between 6 AM and 8 PM with home pick-up, skill progress notes, and theory mock tests.',
              },
              {
                step: '03',
                title: 'Pass Your RTO Test',
                desc: 'Automatic 30-day learner licence tracking, test-day school car booking, and full licence support.',
              },
            ].map((item) => (
              <div key={item.step} className="edrive-card-3d rounded-2xl bg-white p-6 edrive-card-shadow">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FCE6DC] text-sm font-extrabold text-[#C81035]">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-bold text-[#171717]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#666666]">{item.desc}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Courses & Fees — Warm Off-White Full-Bleed Band */}
      <section id="courses" className="bg-[#FFFDFC] py-16 sm:py-20">
        <Reveal className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-2">
            <div>
              <Badge color="peach">Our Courses</Badge>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#171717] sm:text-3xl">
                Courses &amp; Fees
              </h2>
            </div>
            <span className="text-xs font-medium text-[#666666]">All course prices include 18% GST</span>
          </div>

          {loadingCourses ? (
            <div className="py-8 text-sm text-[#666666]">Loading courses...</div>
          ) : (
            <div className="edrive-stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {courses.map((c) => (
                <div
                  key={c.id}
                  className="edrive-card-3d flex flex-col justify-between rounded-2xl bg-white p-6 edrive-card-shadow"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <Badge color="crimson" className="uppercase">
                        {c.vehicle_type}
                      </Badge>
                      <span className="text-xs font-medium text-[#888888]">{c.code}</span>
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-[#171717]">{c.name}</h3>
                    <div className="mt-2 text-2xl font-extrabold text-[#C81035]">
                      {formatRupees(c.price_paise)}
                    </div>
                    <ul className="mt-4 space-y-2 text-xs text-[#666666]">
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
                    href="#contact"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        interestedCourseId: String(c.id),
                        vehicleType: c.vehicle_type,
                      }))
                    }
                    className="mt-6 block rounded-full bg-[#FCE6DC] py-2.5 text-center text-xs font-semibold text-[#C81035] transition hover:bg-[#C81035] hover:text-white"
                  >
                    Enquire for {c.name}
                  </a>
                </div>
              ))}
            </div>
          )}
        </Reveal>
      </section>

      {/* Contact / Quick Enquiry + Reviews — Soft Peach Full-Bleed Band */}
      <section id="contact" className="bg-[#FCE6DC]/40 py-16 sm:py-20">
        <Reveal className="mx-auto grid max-w-7xl gap-8 px-5 sm:px-8 lg:grid-cols-5">
          <div className="rounded-3xl bg-white p-6 edrive-card-shadow sm:p-8 lg:col-span-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FCE6DC] text-[#C81035]">
                <PhoneCall className="h-4 w-4" />
              </span>
              <h2 className="text-xl font-extrabold text-[#171717]">Quick Enquiry — Start Learning</h2>
            </div>
            <p className="mt-1.5 text-sm text-[#666666]">
              Enter your details once. We’ll call you back and reuse them automatically at enrollment.
            </p>

            {submitted && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-[#B7E4C7] bg-[#E9F7EF] p-3.5 text-sm text-[#1D6F42]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  Thank you, <strong>{submitted.learner?.full_name}</strong>! Enquiry #{submitted.enquiryId} saved.
                  Learner code: <strong>{submitted.learner?.learner_code || 'Assigned'}</strong>.
                </div>
              </div>
            )}

            {mutation.isError && (
              <div className="mt-4 rounded-2xl border border-[#F3C5CE] bg-[#FDE8EC] p-3.5 text-sm text-[#A30C2A]">
                {mutation.error.message}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Full Name" required>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g. Rohan Kulkarni"
                  className={inputClass}
                />
              </Field>
              <Field label="Phone Number" required>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="10-digit mobile"
                  className={inputClass}
                />
              </Field>
              <Field label="Course">
                <select
                  value={form.interestedCourseId}
                  onChange={(e) => setForm({ ...form, interestedCourseId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select a course...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({formatRupees(c.price_paise)})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Pick-up Area">
                <input
                  type="text"
                  value={form.pickupArea}
                  onChange={(e) => setForm({ ...form, pickupArea: e.target.value })}
                  placeholder="Kothrud, Baner, Wakad..."
                  className={inputClass}
                />
              </Field>
              <div className="flex items-center gap-2 sm:col-span-2">
                <input
                  id="edrive-hasLl"
                  type="checkbox"
                  checked={form.hasLl}
                  onChange={(e) => setForm({ ...form, hasLl: e.target.checked })}
                  className="h-4 w-4 rounded border-[#E6DCD7] accent-[#C81035]"
                />
                <label htmlFor="edrive-hasLl" className="text-sm text-[#171717]">
                  I already have a Learner’s Licence (LL)
                </label>
              </div>
              <div className="sm:col-span-2">
                <Field label="Notes / Preferred Timing">
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Morning 7 AM slot, prefer female instructor..."
                    className={inputClass}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" size="lg" disabled={mutation.isPending} className="w-full">
                  {mutation.isPending ? 'Submitting...' : 'Submit Enquiry'}
                </Button>
              </div>
            </form>
          </div>

          <div className="rounded-3xl bg-white p-6 edrive-card-shadow sm:p-8 lg:col-span-2">
            <h2 className="text-xl font-extrabold text-[#171717]">Learner Reviews</h2>
            <div className="mt-5 space-y-4">
              {reviews.length === 0 ? (
                <p className="text-sm text-[#666666]">No public reviews yet.</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.id} className="rounded-2xl bg-[#FCE6DC]/45 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#171717]">{r.learner_name}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#C81035]">
                        <Star className="h-3.5 w-3.5 fill-[#C81035] text-[#C81035]" />
                        {r.rating}/5
                      </span>
                    </div>
                    {r.course_name && (
                      <div className="mt-0.5 text-xs font-semibold text-[#C81035]">{r.course_name}</div>
                    )}
                    <p className="mt-2 text-sm leading-relaxed text-[#666666]">{r.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </Reveal>
      </section>

      {/* Open Full-Width Footer */}
      <footer className="border-t border-[#F2E9E5] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs font-medium text-[#666666] sm:px-8">
          <div className="flex items-center gap-6">
            <EDriveLogo size="sm" />
            <a href="#contact" className="transition hover:text-[#171717]">
              Help
            </a>
            <a href="#how-it-works" className="transition hover:text-[#171717]">
              Terms and Condition
            </a>
          </div>
          <span className="text-[#888888]">FirstGear Driving School Management</span>
        </div>
      </footer>
    </div>
  );
}
