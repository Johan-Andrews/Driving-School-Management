import { Car, Clock, GraduationCap, Home, MapPin, Monitor, Phone, User, UserCheck } from 'lucide-react';
import {
  KIND_LABEL,
  STATUS_META,
  VEHICLE_BADGE,
  durationMinutesBetween,
  formatIstDayHeading,
  getLessonVehicleType,
  utcSqlToIstTime,
} from '../calendarUtils.js';

export function CourseCountdownCard({ courseName, lessonsUsed, lessonsIncluded, lessonsRemaining, extraLessonsTaken }) {
  if (lessonsIncluded == null) {
    return (
      <div className="rounded-xl border border-[#F2E9E5] bg-[#FFFDFC] px-3 py-2 text-xs text-[#666666]">
        <span className="font-semibold text-[#171717]">{courseName || 'Course'}:</span> Pay-per-lesson / no fixed quota
      </div>
    );
  }

  const used = Number(lessonsUsed || 0);
  const total = Number(lessonsIncluded || 0);
  const remaining = lessonsRemaining != null ? Number(lessonsRemaining) : Math.max(0, total - used);
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;

  return (
    <div className="rounded-xl border border-[#F3C5CE] bg-[#FCE6DC]/45 p-3 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#171717]">
          <GraduationCap className="h-3.5 w-3.5 text-[#C81035]" />
          {courseName || 'Course countdown'}
        </span>
        <span className="font-bold text-[#C81035]">
          {used} of {total} used
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#F5CBB8]/60">
        <div
          className={`h-full rounded-full transition-all ${pct >= 100 ? 'bg-[#A30C2A]' : 'bg-[#C81035]'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#666666]">
        <span>
          <strong className="text-[#171717]">{remaining}</strong> remaining
        </span>
        {Number(extraLessonsTaken || 0) > 0 && (
          <span className="rounded-full bg-[#FCE6DC] px-2 py-0.5 font-semibold text-[#9A3412]">
            {extraLessonsTaken} extra
          </span>
        )}
      </div>
    </div>
  );
}

function BookingDetailCard({ lesson, isSelected, onSelect, onCancel, isCancelling }) {
  const st = STATUS_META[lesson.status] || STATUS_META.scheduled;
  const vt = getLessonVehicleType(lesson);
  const vb = VEHICLE_BADGE[vt];
  const duration = durationMinutesBetween(lesson.start_at, lesson.end_at);
  const startTime = utcSqlToIstTime(lesson.start_at);
  const endTime = utcSqlToIstTime(lesson.end_at);
  const isPickup = lesson.pickup_required === 1;

  return (
    <div
      onClick={() => onSelect(lesson)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(lesson);
        }
      }}
      className={`rounded-2xl border p-4 transition space-y-3 cursor-pointer ${
        isSelected
          ? 'border-[#C81035] bg-white ring-2 ring-[#FDE8EC] edrive-card-shadow-md'
          : 'border-[#F2E9E5] bg-white hover:border-[#F3C5CE]'
      }`}
    >
      {/* Top row: IST Time + Status + Vehicle badges */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-bold text-[#171717]">
            <Clock className="h-4 w-4 shrink-0 text-[#C81035]" />
            <span>
              {startTime}–{endTime} IST
            </span>
            {duration > 0 && <span className="text-xs font-medium text-[#666666]">({duration} min)</span>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${st.badge}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
              {st.label}
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${vb.classes}`}>
              {vb.label}
            </span>
            <span className="rounded-full bg-[#F3EFED] px-2 py-0.5 text-[11px] font-medium text-[#555555]">
              {KIND_LABEL[lesson.kind] || lesson.kind}
            </span>
            {lesson.is_extra === 1 && (
              <span className="rounded-full border border-[#F5CBB8] bg-[#FCE6DC] px-2 py-0.5 text-[11px] font-semibold text-[#9A3412]">
                Extra
              </span>
            )}
          </div>
        </div>

        {['scheduled', 'confirmed'].includes(lesson.status) && (
          <button
            type="button"
            disabled={isCancelling}
            onClick={(e) => {
              e.stopPropagation();
              onCancel(lesson.id);
            }}
            className="rounded-full border border-[#F3C5CE] bg-[#FDE8EC] px-3 py-1 text-xs font-semibold text-[#A30C2A] hover:bg-[#F5CBB8]/60 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>

      {/* Full details grid */}
      <div className="grid gap-2 text-xs text-[#666666] sm:grid-cols-2">
        <div className="flex items-start gap-2 rounded-xl bg-[#FFFDFC] px-2.5 py-2 ring-1 ring-[#F2E9E5]">
          <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C81035]" />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#888888]">Learner</div>
            <div className="truncate font-semibold text-[#171717]">{lesson.learner_name}</div>
            {lesson.learner_phone && (
              <div className="inline-flex items-center gap-1 text-[11px] text-[#666666]">
                <Phone className="h-3 w-3" /> {lesson.learner_phone}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl bg-[#FFFDFC] px-2.5 py-2 ring-1 ring-[#F2E9E5]">
          <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C81035]" />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#888888]">Instructor</div>
            <div className="truncate font-semibold text-[#171717]">
              {lesson.instructor_name || 'Unassigned'}
            </div>
            {lesson.instructor_gender && (
              <div className="text-[11px] capitalize text-[#666666]">{lesson.instructor_gender}</div>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl bg-[#FFFDFC] px-2.5 py-2 ring-1 ring-[#F2E9E5]">
          {vt === 'simulator' ? (
            <Monitor className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#171717]" />
          ) : (
            <Car className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C81035]" />
          )}
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#888888]">
              {vt === 'simulator' ? 'Simulator Station' : 'Vehicle / Fleet No.'}
            </div>
            <div className="truncate font-semibold text-[#171717]">
              {vt === 'simulator' ? lesson.simulator_name || 'TBD' : lesson.fleet_no || 'Unassigned'}
            </div>
            {vt !== 'simulator' && (
              <div className="text-[11px] capitalize text-[#666666]">{lesson.vehicle_type || '—'}</div>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl bg-[#FFFDFC] px-2.5 py-2 ring-1 ring-[#F2E9E5]">
          {isPickup ? (
            <Home className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D6F42]" />
          ) : (
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#888888]" />
          )}
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#888888]">Pick-up</div>
            <div className={`font-semibold ${isPickup ? 'text-[#1D6F42]' : 'text-[#555555]'}`}>
              {isPickup ? 'Home pick-up' : 'No home pick-up'}
            </div>
            {lesson.pickup_address && (
              <div className="text-[11px] text-[#666666] break-words">{lesson.pickup_address}</div>
            )}
          </div>
        </div>
      </div>

      {/* Course Countdown */}
      {lesson.enrollment_id ? (
        <CourseCountdownCard
          courseName={lesson.course_name}
          lessonsUsed={lesson.lessons_used}
          lessonsIncluded={lesson.lessons_included}
          lessonsRemaining={lesson.lessons_remaining}
        />
      ) : lesson.kind === 'trial' ? (
        <div className="rounded-xl border border-[#F2E9E5] bg-[#FFFDFC] px-3 py-2 text-xs text-[#666666]">
          Trial lesson (no enrollment / does not count toward a course)
        </div>
      ) : null}

      {lesson.cancel_reason && (
        <div className="rounded-xl bg-[#FDE8EC] px-3 py-1.5 text-[11px] text-[#A30C2A]">
          <span className="font-semibold">Cancel reason:</span> {lesson.cancel_reason}
        </div>
      )}
    </div>
  );
}

export function LessonDetailPanel({
  selectedDate,
  dayLessons,
  selectedLessonId,
  onSelectLesson,
  onCancelLesson,
  isCancelling,
}) {
  return (
    <div className="rounded-2xl bg-white p-5 edrive-card-shadow space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2E9E5] pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#171717]">{formatIstDayHeading(selectedDate)}</h3>
          <p className="text-xs text-[#666666]">
            {dayLessons.length === 0
              ? 'No lessons booked on this date — pick a free slot below to book.'
              : `${dayLessons.length} booked lesson(s) · All times shown in IST`}
          </p>
        </div>
      </div>

      {dayLessons.length > 0 && (
        <div className="space-y-3">
          {dayLessons.map((lesson) => (
            <BookingDetailCard
              key={lesson.id}
              lesson={lesson}
              isSelected={selectedLessonId === lesson.id}
              onSelect={onSelectLesson}
              onCancel={onCancelLesson}
              isCancelling={isCancelling}
            />
          ))}
        </div>
      )}
    </div>
  );
}
