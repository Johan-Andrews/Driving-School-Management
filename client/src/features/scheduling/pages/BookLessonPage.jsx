import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Car, Check, Clock, Home, RefreshCw, User, X } from 'lucide-react';
import { useAuth } from '../../../app/auth/AuthContext.jsx';
import { formatDateIST } from '../../../shared/utils/format.js';
import {
  bookLesson,
  cancelLesson,
  fetchLessons,
  fetchSchedulingMeta,
  searchSlots,
} from '../api.js';

function todayIstDate() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

const STATUS_BADGE = {
  scheduled: 'bg-indigo-100 text-indigo-700',
  confirmed: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-amber-100 text-amber-700',
  completed: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-slate-200 text-slate-600',
  cancelled_late: 'bg-red-100 text-red-700',
  no_show: 'bg-red-100 text-red-700',
  rescheduled: 'bg-slate-100 text-slate-500',
};

export function BookLessonPage() {
  const { user } = useAuth();
  const isStaff = user?.role === 'owner' || user?.role === 'office_staff';
  const qc = useQueryClient();

  const [filters, setFilters] = useState({
    date: todayIstDate(),
    vehicleType: 'car',
    kind: 'driving',
    prefersFemale: false,
    strictFemale: false,
    pickupRequired: false,
    instructorId: '',
  });
  const [selectedLearnerId, setSelectedLearnerId] = useState('');
  const [bookingSlot, setBookingSlot] = useState(null);
  const [pickInstructorId, setPickInstructorId] = useState('');
  const [pickVehicleId, setPickVehicleId] = useState('');
  const [pickSimulatorId, setPickSimulatorId] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [banner, setBanner] = useState(null);

  const metaQ = useQuery({ queryKey: ['scheduling-meta'], queryFn: fetchSchedulingMeta });
  const slotsQ = useQuery({
    queryKey: ['scheduling-slots', filters],
    queryFn: () =>
      searchSlots({
        date: filters.date,
        vehicleType: filters.vehicleType,
        kind: filters.kind,
        prefersFemale: filters.prefersFemale ? 'true' : undefined,
        strictFemale: filters.strictFemale ? 'true' : undefined,
        pickupRequired: filters.pickupRequired ? 'true' : undefined,
        instructorId: filters.instructorId || undefined,
      }),
  });
  const lessonsQ = useQuery({ queryKey: ['scheduling-lessons'], queryFn: () => fetchLessons({ limit: 30 }) });

  const learners = metaQ.data?.learners || [];
  const cancelWindowHours = metaQ.data?.cancelWindowHours ?? 3;

  const bookMut = useMutation({
    mutationFn: () =>
      bookLesson({
        learnerId: isStaff ? Number(selectedLearnerId) : undefined,
        kind: bookingSlot.kind,
        instructorId: pickInstructorId ? Number(pickInstructorId) : null,
        vehicleId: bookingSlot.kind === 'simulator' ? null : Number(pickVehicleId),
        simulatorStationId: bookingSlot.kind === 'simulator' ? Number(pickSimulatorId) : null,
        startAt: bookingSlot.startAt,
        endAt: bookingSlot.endAt,
        pickupRequired: filters.pickupRequired,
        pickupAddress: pickupAddress || undefined,
      }),
    onSuccess: (lesson) => {
      qc.invalidateQueries({ queryKey: ['scheduling-slots'] });
      qc.invalidateQueries({ queryKey: ['scheduling-lessons'] });
      qc.invalidateQueries({ queryKey: ['daily-board'] });
      setBookingSlot(null);
      setBanner({
        type: 'ok',
        text: `Booked ${lesson.kind.replace('_', ' ')} lesson for ${formatDateIST(lesson.start_at)}${
          lesson.is_extra ? ' (flagged as extra lesson beyond course quota).' : '.'
        }`,
      });
    },
    onError: (err) => setBanner({ type: 'error', text: err.message }),
  });

  const cancelMut = useMutation({
    mutationFn: (id) => cancelLesson(id, { reason: 'Cancelled from booking screen' }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['scheduling-slots'] });
      qc.invalidateQueries({ queryKey: ['scheduling-lessons'] });
      qc.invalidateQueries({ queryKey: ['daily-board'] });
      setBanner({
        type: 'ok',
        text: res.countsTowardCourse
          ? `Late cancellation (${res.hoursBeforeStart}h before start, inside ${res.cancelWindowHours}h window) — still counts toward course.`
          : 'Lesson cancelled in time — slot released and does not count toward course.',
      });
    },
    onError: (err) => setBanner({ type: 'error', text: err.message }),
  });

  function openSlot(slot) {
    setBookingSlot(slot);
    setPickInstructorId(slot.availableInstructors[0]?.id ? String(slot.availableInstructors[0].id) : '');
    setPickVehicleId(slot.availableVehicles[0]?.id ? String(slot.availableVehicles[0].id) : '');
    setPickSimulatorId(slot.availableSimulators[0]?.id ? String(slot.availableSimulators[0].id) : '');
    if (isStaff && !selectedLearnerId && learners.length > 0) {
      setSelectedLearnerId(String(learners[0].id));
      setPickupAddress(learners[0].pickup_address || learners[0].address_line || '');
    }
  }

  const slots = slotsQ.data?.slots || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Book a Lesson</h1>
        <p className="text-sm text-slate-500">
          Free 15-minute slots (06:00–20:00 IST). Cancelling less than {cancelWindowHours}h before start still counts toward the course.
        </p>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-sm ${
            banner.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="font-semibold">×</button>
        </div>
      )}

      {/* Search Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-medium text-slate-600">
            Date (IST)
            <input
              type="date"
              value={filters.date}
              onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Lesson Kind
            <select
              value={filters.kind}
              onChange={(e) => setFilters((f) => ({ ...f, kind: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            >
              <option value="driving">Driving (course)</option>
              <option value="trial">Trial (no enrollment)</option>
              <option value="refresher">Refresher (60 min)</option>
              <option value="simulator">Simulator (45 min)</option>
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Vehicle Type
            <select
              disabled={filters.kind === 'simulator'}
              value={filters.vehicleType}
              onChange={(e) => setFilters((f) => ({ ...f, vehicleType: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100"
            >
              <option value="car">Car (45 min)</option>
              <option value="scooter">Scooter (30 min)</option>
            </select>
          </label>
          <div className="flex flex-col justify-end gap-1.5 text-sm">
            <label className="inline-flex items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={filters.prefersFemale}
                onChange={(e) => setFilters((f) => ({ ...f, prefersFemale: e.target.checked }))}
                className="rounded border-slate-300 text-indigo-600"
              />
              Prefer woman instructor
            </label>
            <label className="inline-flex items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={filters.pickupRequired}
                onChange={(e) => setFilters((f) => ({ ...f, pickupRequired: e.target.checked }))}
                className="rounded border-slate-300 text-indigo-600"
              />
              <Home className="h-3.5 w-3.5 text-slate-400" /> Home pick-up
            </label>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            {slotsQ.data ? `${slots.length} free slot(s) · ${slotsQ.data.durationMinutes} min each` : 'Searching…'}
          </span>
          <button
            type="button"
            onClick={() => slotsQ.refetch()}
            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-800"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh slots
          </button>
        </div>
      </div>

      {/* Free Slots Grid */}
      {slotsQ.isLoading ? (
        <div className="p-4 text-sm text-slate-500">Finding free slots…</div>
      ) : slotsQ.isError ? (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{slotsQ.error.message}</div>
      ) : slots.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No free slots found for {filters.date}. Try another date or lesson type.
          {filters.kind === 'simulator' && ' (Staff can add simulator stations under Classes & Sims.)'}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {slots.map((slot) => (
            <button
              key={slot.startAt}
              type="button"
              onClick={() => openSlot(slot)}
              className={`rounded-xl border p-3 text-left transition active:scale-[0.98] ${
                bookingSlot?.startAt === slot.startAt
                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-900 hover:border-indigo-400 hover:bg-indigo-50/40'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <Clock className="h-3.5 w-3.5 shrink-0 opacity-75" />
                {slot.startTimeIST}–{slot.endTimeIST}
              </div>
              <div className={`mt-1 text-xs ${bookingSlot?.startAt === slot.startAt ? 'text-indigo-100' : 'text-slate-500'}`}>
                {slot.kind === 'simulator'
                  ? `${slot.availableSimulators.length} sim free`
                  : `${slot.availableInstructors.length} inst · ${slot.availableVehicles.length} ${slot.vehicleType}`}
              </div>
              {slot.matchesFemalePreference && filters.prefersFemale && (
                <div className={`mt-1 text-[11px] font-medium ${bookingSlot?.startAt === slot.startAt ? 'text-white' : 'text-pink-600'}`}>
                  Woman instructor free
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Confirm Booking Sheet */}
      {bookingSlot && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            bookMut.mutate();
          }}
          className="rounded-xl border-2 border-indigo-600 bg-white p-5 shadow-md space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Confirm {bookingSlot.kind} — {filters.date} · {bookingSlot.startTimeIST}–{bookingSlot.endTimeIST} IST
              </h2>
              <p className="text-xs text-slate-500">Protected against double-booking at the database level.</p>
            </div>
            <button type="button" onClick={() => setBookingSlot(null)} className="text-slate-400 hover:text-slate-700">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {isStaff && (
              <label className="block text-xs font-medium text-slate-600">
                Learner
                <select
                  required
                  value={selectedLearnerId}
                  onChange={(e) => {
                    setSelectedLearnerId(e.target.value);
                    const found = learners.find((l) => String(l.id) === e.target.value);
                    if (found) setPickupAddress(found.pickup_address || found.address_line || '');
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">Select learner…</option>
                  {learners.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.full_name} {l.course_name ? `(${l.course_name})` : '(prospect)'}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {bookingSlot.kind === 'simulator' ? (
              <label className="block text-xs font-medium text-slate-600">
                Simulator Station
                <select
                  required
                  value={pickSimulatorId}
                  onChange={(e) => setPickSimulatorId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                >
                  {bookingSlot.availableSimulators.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <label className="block text-xs font-medium text-slate-600">
                  Instructor
                  <select
                    required
                    value={pickInstructorId}
                    onChange={(e) => setPickInstructorId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  >
                    {bookingSlot.availableInstructors.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.gender})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium text-slate-600">
                  Vehicle
                  <select
                    required
                    value={pickVehicleId}
                    onChange={(e) => setPickVehicleId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  >
                    {bookingSlot.availableVehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.fleetNo} ({v.transmission})
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {filters.pickupRequired && (
              <label className="block text-xs font-medium text-slate-600 sm:col-span-2 lg:col-span-3">
                Pick-up Address
                <input
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="Enter Pune pick-up address"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBookingSlot(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={bookMut.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Check className="h-4 w-4" /> Confirm Booking
            </button>
          </div>
        </form>
      )}

      {/* Upcoming & Recent Lessons */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Calendar className="h-4 w-4 text-indigo-600" /> {isStaff ? 'Scheduled & Recent Lessons' : 'My Lessons'}
        </div>
        {lessonsQ.isLoading ? (
          <p className="text-sm text-slate-500">Loading lessons…</p>
        ) : (lessonsQ.data || []).length === 0 ? (
          <p className="text-sm text-slate-400">No lessons yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {lessonsQ.data.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                    <span>{formatDateIST(l.start_at)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_BADGE[l.status] || 'bg-slate-100'}`}>
                      {l.status.replace('_', ' ')}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs capitalize text-slate-600">{l.kind.replace('_', ' ')}</span>
                    {l.is_extra === 1 && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800">Extra</span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1"><User className="h-3 w-3" /> {l.learner_name}</span>
                    {l.instructor_name && <span>Inst: {l.instructor_name}</span>}
                    {l.fleet_no && <span className="inline-flex items-center gap-1"><Car className="h-3 w-3" /> {l.fleet_no}</span>}
                    {l.lessons_included != null && (
                      <span className="font-medium text-indigo-600">
                        Course: {l.lessons_used}/{l.lessons_included} used
                      </span>
                    )}
                  </div>
                </div>
                {['scheduled', 'confirmed'].includes(l.status) && (
                  <button
                    type="button"
                    onClick={() => cancelMut.mutate(l.id)}
                    disabled={cancelMut.isPending}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

