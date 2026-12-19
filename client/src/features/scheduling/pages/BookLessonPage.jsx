import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck2, Check, Clock, Home, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../../../app/auth/AuthContext.jsx';
import { formatDateIST } from '../../../shared/utils/format.js';
import {
  bookLesson,
  cancelLesson,
  fetchCountdown,
  fetchLessons,
  fetchSchedulingMeta,
  searchSlots,
} from '../api.js';
import {
  VEHICLE_BADGE,
  addDays,
  buildMonthGrid,
  buildWeekDays,
  formatIstDayHeading,
  groupLessonsByIstDate,
  istDateRangeToUtcSql,
  shiftMonth,
  todayIstDate,
  utcSqlToIstDate,
} from '../calendarUtils.js';
import { LessonCalendar } from '../components/LessonCalendar.jsx';
import { CourseCountdownCard, LessonDetailPanel } from '../components/LessonDetailPanel.jsx';

export function BookLessonPage() {
  const { user } = useAuth();
  const isStaff = user?.role === 'office_staff';
  const qc = useQueryClient();

  const initialToday = todayIstDate();
  const [viewMode, setViewMode] = useState('month');
  const [anchorDate, setAnchorDate] = useState(initialToday);
  const [selectedLessonId, setSelectedLessonId] = useState(null);

  const [filters, setFilters] = useState({
    date: initialToday,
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

  // Compute visible calendar date range in UTC SQL for fetching booked lessons
  const calendarRange = useMemo(() => {
    if (viewMode === 'month') {
      const cells = buildMonthGrid(anchorDate);
      return istDateRangeToUtcSql(cells[0].date, cells[cells.length - 1].date);
    }
    const days = buildWeekDays(anchorDate);
    return istDateRangeToUtcSql(days[0].date, days[6].date);
  }, [viewMode, anchorDate]);

  const metaQ = useQuery({ queryKey: ['scheduling-meta'], queryFn: fetchSchedulingMeta });

  const calendarLessonsQ = useQuery({
    queryKey: ['scheduling-lessons-calendar', viewMode, calendarRange.from, calendarRange.to],
    queryFn: () =>
      fetchLessons({
        from: calendarRange.from,
        to: calendarRange.to,
        limit: 250,
      }),
  });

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

  // Fetch active course countdown for the learner being booked (when slot confirmation is open)
  const countdownLearnerId = isStaff ? selectedLearnerId : user?.role === 'learner' ? '0' : '';
  const countdownQ = useQuery({
    queryKey: ['scheduling-countdown', countdownLearnerId],
    queryFn: () => fetchCountdown(countdownLearnerId),
    enabled: Boolean(bookingSlot && countdownLearnerId),
  });

  const learners = metaQ.data?.learners || [];
  const cancelWindowHours = metaQ.data?.cancelWindowHours ?? 3;
  const calendarLessons = calendarLessonsQ.data || [];

  const lessonsByDate = useMemo(() => groupLessonsByIstDate(calendarLessons), [calendarLessons]);
  const dayLessons = lessonsByDate.get(filters.date) || [];

  const activeEnrollment = useMemo(() => {
    const list = countdownQ.data || [];
    return list.find((e) => e.status === 'active') || list[0] || null;
  }, [countdownQ.data]);

  function handleSelectDate(dateStr) {
    setFilters((f) => ({ ...f, date: dateStr }));
    setBookingSlot(null);
    const list = lessonsByDate.get(dateStr) || [];
    setSelectedLessonId(list[0]?.id || null);
    if (viewMode === 'month' && dateStr.slice(0, 7) !== anchorDate.slice(0, 7)) {
      setAnchorDate(dateStr);
    }
  }

  function handleSelectLesson(lesson) {
    const lessonDate = utcSqlToIstDate(lesson.start_at);
    if (lessonDate) {
      setFilters((f) => ({ ...f, date: lessonDate }));
      if (lessonDate.slice(0, 7) !== anchorDate.slice(0, 7) && viewMode === 'month') {
        setAnchorDate(lessonDate);
      }
    }
    setSelectedLessonId(lesson.id);
    setBookingSlot(null);
  }

  function handlePrev() {
    setAnchorDate((d) => (viewMode === 'month' ? shiftMonth(d, -1) : addDays(d, -7)));
  }

  function handleNext() {
    setAnchorDate((d) => (viewMode === 'month' ? shiftMonth(d, 1) : addDays(d, 7)));
  }

  function handleToday() {
    const today = todayIstDate();
    setAnchorDate(today);
    handleSelectDate(today);
  }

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
      qc.invalidateQueries({ queryKey: ['scheduling-lessons-calendar'] });
      qc.invalidateQueries({ queryKey: ['scheduling-countdown'] });
      qc.invalidateQueries({ queryKey: ['daily-board'] });
      setBookingSlot(null);
      setSelectedLessonId(lesson.id);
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
      qc.invalidateQueries({ queryKey: ['scheduling-lessons-calendar'] });
      qc.invalidateQueries({ queryKey: ['scheduling-countdown'] });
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
    setSelectedLessonId(null);
    setPickInstructorId(slot.availableInstructors[0]?.id ? String(slot.availableInstructors[0].id) : '');
    setPickVehicleId(slot.availableVehicles[0]?.id ? String(slot.availableVehicles[0].id) : '');
    setPickSimulatorId(slot.availableSimulators[0]?.id ? String(slot.availableSimulators[0].id) : '');
    if (isStaff && !selectedLearnerId && learners.length > 0) {
      setSelectedLearnerId(String(learners[0].id));
      setPickupAddress(learners[0].pickup_address || learners[0].address_line || '');
    }
  }

  const slots = slotsQ.data?.slots || [];
  const slotVehicleType = bookingSlot?.kind === 'simulator' ? 'simulator' : filters.vehicleType;
  const slotVehicleBadge = VEHICLE_BADGE[slotVehicleType] || VEHICLE_BADGE.car;

  const topSectionRef = useRef(null);
  const [canAlignUnderSidebar, setCanAlignUnderSidebar] = useState(false);

  // Pull the 3-card row directly beneath the sidebar only when the top calendar row clears it
  useEffect(() => {
    const checkAlignment = () => {
      const topEl = topSectionRef.current;
      const asideEl = document.querySelector('aside');
      if (!topEl || !asideEl || window.innerWidth < 1024) {
        setCanAlignUnderSidebar(false);
        return;
      }
      const asideStyle = window.getComputedStyle(asideEl);
      if (asideStyle.display === 'none' || asideStyle.position === 'fixed') {
        setCanAlignUnderSidebar(false);
        return;
      }
      const navEl = asideEl.querySelector('nav') || asideEl;
      const topBottom = topEl.getBoundingClientRect().bottom;
      const navBottom = navEl.getBoundingClientRect().bottom;
      setCanAlignUnderSidebar(topBottom >= navBottom - 4);
    };

    checkAlignment();
    window.addEventListener('resize', checkAlignment);
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(checkAlignment);
      if (topSectionRef.current) ro.observe(topSectionRef.current);
      const navEl = document.querySelector('aside nav');
      if (navEl) ro.observe(navEl);
    }
    return () => {
      window.removeEventListener('resize', checkAlignment);
      if (ro) ro.disconnect();
    };
  }, [viewMode, banner, calendarLessonsQ.isError]);

  return (
    <div className="space-y-4">
      <div ref={topSectionRef} className="space-y-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#171717] sm:text-2xl">
            Lesson Calendar & Booking
          </h1>
          <p className="text-xs text-[#666666] sm:text-sm">
            Pick a day on the calendar to view booked lessons (IST) or reserve a 15-minute slot (06:00–20:00 IST).
            Cancelling under {cancelWindowHours}h before start still counts toward the course.
          </p>
        </div>

        {banner && (
          <div
            className={`flex items-center justify-between rounded-lg border px-3.5 py-2 text-xs sm:text-sm ${
              banner.type === 'error'
                ? 'border-[#F3C5CE] bg-[#FDE8EC] text-[#A30C2A]'
                : 'border-[#B7E4C7] bg-[#E9F7EF] text-[#1D6F42]'
            }`}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} className="font-semibold">
              ×
            </button>
          </div>
        )}

        {/* Compact Monthly / Weekly Calendar */}
        <LessonCalendar
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          anchorDate={anchorDate}
          selectedDate={filters.date}
          selectedLessonId={selectedLessonId}
          lessonsByDate={lessonsByDate}
          isLoading={calendarLessonsQ.isLoading}
          onPrev={handlePrev}
          onNext={handleNext}
          onToday={handleToday}
          onSelectDate={handleSelectDate}
          onSelectLesson={handleSelectLesson}
        />

        {calendarLessonsQ.isError && (
          <div className="rounded-lg border border-[#F3C5CE] bg-[#FDE8EC] p-2.5 text-xs text-[#A30C2A]">
            Failed to load calendar bookings: {calendarLessonsQ.error.message}
          </div>
        )}
      </div>

      {/* Horizontal 3-Column Row: Booked Slot | Available Slots | Confirm Booking */}
      <div
        className={`grid items-stretch gap-4 transition-none lg:gap-5 xl:gap-6 ${
          canAlignUnderSidebar
            ? 'lg:-ml-[264px] lg:w-[calc(100%+264px)] lg:grid-cols-[240px_minmax(0,1fr)_310px]'
            : 'lg:grid-cols-[minmax(200px,240px)_minmax(0,1fr)_minmax(240px,295px)]'
        }`}
      >
        {/* Column 1: Booked Slot (directly below sidebar when aligned) */}
        <div className="min-w-0">
          <LessonDetailPanel
            selectedDate={filters.date}
            dayLessons={dayLessons}
            selectedLessonId={selectedLessonId}
            onSelectLesson={handleSelectLesson}
            onCancelLesson={(id) => cancelMut.mutate(id)}
            isCancelling={cancelMut.isPending}
            compact
          />
        </div>

        {/* Column 2: Available Slots Filters + Grid */}
        <div className="min-w-0 rounded-2xl bg-white p-4 edrive-card-shadow space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2E9E5] pb-2.5">
            <div>
              <h3 className="text-sm font-extrabold text-[#171717]">Available Slots</h3>
              <p className="text-[11px] text-[#666666]">
                {formatIstDayHeading(filters.date)}
                {slotsQ.data ? ` · ${slots.length} free (${slotsQ.data.durationMinutes}m)` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => slotsQ.refetch()}
              className="inline-flex items-center gap-1 rounded-full bg-[#FCE6DC]/70 px-2.5 py-1 text-[11px] font-semibold text-[#C81035] hover:bg-[#FCE6DC]"
            >
              <RefreshCw className="h-3 w-3" /> Refresh
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="block text-[11px] font-medium text-[#666666]">
              Lesson Kind
              <select
                value={filters.kind}
                onChange={(e) => {
                  setBookingSlot(null);
                  setFilters((f) => ({ ...f, kind: e.target.value }));
                }}
                className="mt-1 w-full rounded-lg border border-[#E6DCD7] px-2.5 py-1.5 text-xs text-[#171717]"
              >
                <option value="driving">Driving (course)</option>
                <option value="trial">Trial (no enrollment)</option>
                <option value="refresher">Refresher (60 min)</option>
                <option value="simulator">Simulator (45 min)</option>
              </select>
            </label>

            <label className="block text-[11px] font-medium text-[#666666]">
              Vehicle Type
              <select
                disabled={filters.kind === 'simulator'}
                value={filters.vehicleType}
                onChange={(e) => {
                  setBookingSlot(null);
                  setFilters((f) => ({ ...f, vehicleType: e.target.value }));
                }}
                className="mt-1 w-full rounded-lg border border-[#E6DCD7] px-2.5 py-1.5 text-xs text-[#171717] disabled:bg-[#F3EFED]"
              >
                <option value="car">Car (45 min)</option>
                <option value="scooter">Scooter (30 min)</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[#F5ECE8] pb-2.5 text-[11px] font-medium">
            <label className="inline-flex items-center gap-1.5 text-[#555555]">
              <input
                type="checkbox"
                checked={filters.prefersFemale}
                onChange={(e) => setFilters((f) => ({ ...f, prefersFemale: e.target.checked }))}
                className="rounded border-[#E6DCD7] text-[#C81035]"
              />
              Prefer woman instructor
            </label>
            <label className="inline-flex items-center gap-1.5 text-[#555555]">
              <input
                type="checkbox"
                checked={filters.pickupRequired}
                onChange={(e) => setFilters((f) => ({ ...f, pickupRequired: e.target.checked }))}
                className="rounded border-[#E6DCD7] text-[#C81035]"
              />
              <Home className="h-3 w-3 text-[#888888]" /> Home pick-up
            </label>
          </div>

          {/* Free Slots Grid */}
          {slotsQ.isLoading ? (
            <div className="py-4 text-xs text-[#666666]">Finding free slots…</div>
          ) : slotsQ.isError ? (
            <div className="rounded-lg bg-[#FDE8EC] p-3 text-xs text-[#A30C2A]">{slotsQ.error.message}</div>
          ) : slots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E6DCD7] bg-[#FFFDFC] p-5 text-center text-xs text-[#666666]">
              No free slots found for {filters.date}. Try selecting another date on the calendar or changing filters.
              {filters.kind === 'simulator' && ' (Staff can add simulator stations under Classes & Sims.)'}
            </div>
          ) : (
            <div className="grid max-h-[340px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
              {slots.map((slot) => (
                <button
                  key={slot.startAt}
                  type="button"
                  onClick={() => openSlot(slot)}
                  className={`rounded-xl border p-2 text-left transition active:scale-[0.98] ${
                    bookingSlot?.startAt === slot.startAt
                      ? 'border-[#C81035] bg-[#C81035] text-white shadow-sm'
                      : 'border-[#F2E9E5] bg-white text-[#171717] hover:border-[#C81035] hover:bg-[#FCE6DC]/40'
                  }`}
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    <Clock className="h-3 w-3 shrink-0 opacity-75" />
                    {slot.startTimeIST}–{slot.endTimeIST}
                  </div>
                  <div
                    className={`mt-0.5 text-[10px] ${
                      bookingSlot?.startAt === slot.startAt ? 'text-[#FCE6DC]' : 'text-[#666666]'
                    }`}
                  >
                    {slot.kind === 'simulator'
                      ? `${slot.availableSimulators.length} sim free`
                      : `${slot.availableInstructors.length} inst · ${slot.availableVehicles.length} ${slot.vehicleType}`}
                  </div>
                  {slot.matchesFemalePreference && filters.prefersFemale && (
                    <div
                      className={`mt-0.5 text-[9px] font-semibold ${
                        bookingSlot?.startAt === slot.startAt ? 'text-white' : 'text-[#C81035]'
                      }`}
                    >
                      Woman inst free
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Column 3: Confirm Booking Card (horizontal alongside Booked Slot & Available Slots) */}
        <div className="min-w-0">
          {bookingSlot ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                bookMut.mutate();
              }}
              className="h-full rounded-2xl border-2 border-[#C81035] bg-white p-4 edrive-card-shadow-md space-y-3"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#F2E9E5] pb-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-sm font-extrabold text-[#171717]">Confirm Slot</h2>
                    <span className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${slotVehicleBadge.classes}`}>
                      {slotVehicleBadge.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#C81035]">
                    {bookingSlot.startTimeIST}–{bookingSlot.endTimeIST} IST · {bookingSlot.durationMinutes}m
                  </p>
                  <p className="text-[10px] capitalize text-[#666666]">
                    {bookingSlot.kind} · {formatIstDayHeading(filters.date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBookingSlot(null)}
                  className="text-[#888888] hover:text-[#555555]"
                  aria-label="Close confirm booking"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Learner Course Countdown Preview */}
              {bookingSlot.kind !== 'trial' && activeEnrollment && (
                <CourseCountdownCard
                  courseName={activeEnrollment.course_name}
                  lessonsUsed={activeEnrollment.lessons_used}
                  lessonsIncluded={activeEnrollment.lessons_included}
                  lessonsRemaining={activeEnrollment.lessons_remaining}
                  extraLessonsTaken={activeEnrollment.extra_lessons_taken}
                />
              )}

              <div className="space-y-2.5">
                {isStaff && (
                  <label className="block text-[11px] font-medium text-[#666666]">
                    Learner
                    <select
                      required
                      value={selectedLearnerId}
                      onChange={(e) => {
                        setSelectedLearnerId(e.target.value);
                        const found = learners.find((l) => String(l.id) === e.target.value);
                        if (found) setPickupAddress(found.pickup_address || found.address_line || '');
                      }}
                      className="mt-1 w-full rounded-lg border border-[#E6DCD7] px-2.5 py-1.5 text-xs text-[#171717]"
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
                  <label className="block text-[11px] font-medium text-[#666666]">
                    Simulator Station
                    <select
                      required
                      value={pickSimulatorId}
                      onChange={(e) => setPickSimulatorId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E6DCD7] px-2.5 py-1.5 text-xs text-[#171717]"
                    >
                      {bookingSlot.availableSimulators.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <>
                    <label className="block text-[11px] font-medium text-[#666666]">
                      Instructor
                      <select
                        required
                        value={pickInstructorId}
                        onChange={(e) => setPickInstructorId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#E6DCD7] px-2.5 py-1.5 text-xs text-[#171717]"
                      >
                        {bookingSlot.availableInstructors.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.name} ({i.gender})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[11px] font-medium text-[#666666]">
                      Vehicle / Fleet No.
                      <select
                        required
                        value={pickVehicleId}
                        onChange={(e) => setPickVehicleId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#E6DCD7] px-2.5 py-1.5 text-xs text-[#171717]"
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
                  <label className="block text-[11px] font-medium text-[#666666]">
                    Pick-up Address
                    <input
                      value={pickupAddress}
                      onChange={(e) => setPickupAddress(e.target.value)}
                      placeholder="Enter Pune pick-up address"
                      className="mt-1 w-full rounded-lg border border-[#E6DCD7] px-2.5 py-1.5 text-xs text-[#171717]"
                    />
                  </label>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="submit"
                  disabled={bookMut.isPending}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#C81035] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A30C2A] disabled:opacity-60"
                >
                  <Check className="h-4 w-4" /> Confirm Booking
                </button>
                <button
                  type="button"
                  onClick={() => setBookingSlot(null)}
                  className="w-full rounded-lg border border-[#E6DCD7] px-4 py-1.5 text-xs font-medium text-[#555555] hover:bg-[#FFFDFC]"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#E6DCD7] bg-white p-5 text-center edrive-card-shadow">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FCE6DC] text-[#C81035]">
                <CalendarCheck2 className="h-5 w-5" />
              </span>
              <h3 className="mt-2.5 text-sm font-extrabold text-[#171717]">Confirm Slot</h3>
              <p className="mt-1 text-xs text-[#666666]">
                Select any free time slot from Available Slots to pick your instructor, vehicle, and confirm booking.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
