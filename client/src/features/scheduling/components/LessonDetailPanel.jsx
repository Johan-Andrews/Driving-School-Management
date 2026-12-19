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

function BookingDetailCard({ lesson, isSelected, onSelect, onCancel, isCancelling, compact = false }) {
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
      className={`rounded-2xl border transition cursor-pointer ${compact ? 'p-3 space-y-2' : 'p-4 space-y-3'} ${
        isSelected
          ? 'border-[#C81035] bg-white ring-2 ring-[#FDE8EC] edrive-card-shadow-md'
          : 'border-[#F2E9E5] bg-white hover:border-[#F3C5CE]'
      }`}
    >
      {/* Top row: IST Time + Status + Vehicle badges */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={`flex items-center gap-1.5 font-bold text-[#171717] ${compact ? 'text-xs' : 'text-sm'}`}>
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#C81035]" />
            <span>
              {startTime}–{endTime} IST
            </span>
            {duration > 0 && <span className="text-[11px] font-medium text-[#666666]">({duration}m)</span>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${st.badge}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
              {st.label}
            </span>
            <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${vb.classes}`}>
              {vb.label}
            </span>
            <span className="rounded-full bg-[#F3EFED] px-1.5 py-0.5 text-[10px] font-medium text-[#555555]">
              {KIND_LABEL[lesson.kind] || lesson.kind}
            </span>
            {lesson.is_extra === 1 && (
              <span className="rounded-full border border-[#F5CBB8] bg-[#FCE6DC] px-1.5 py-0.5 text-[10px] font-semibold text-[#9A3412]">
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
            className="rounded-full border border-[#F3C5CE] bg-[#FDE8EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#A30C2A] hover:bg-[#F5CBB8]/60 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>

      {/* Full details grid */}
      <div className={`grid gap-1.5 text-xs text-[#666666] ${compact ? 'grid-cols-1' : 'sm:grid-cols-2 gap-2'}`}>
        <div className="flex items-start gap-2 rounded-xl bg-[#FFFDFC] px-2 py-1.5 ring-1 ring-[#F2E9E5]">
          <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C81035]" />
          <div className="min-w-0">
            <div className="text-[9px] font-semibold uppercase tracking-wide text-[#888888]">Learner</div>
            <div className="truncate text-xs font-semibold text-[#171717]">{lesson.learner_name}</div>
            {lesson.learner_phone && (
              <div className="inline-flex items-center gap-1 text-[10px] text-[#666666]">
                <Phone className="h-2.5 w-2.5" /> {lesson.learner_phone}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl bg-[#FFFDFC] px-2 py-1.5 ring-1 ring-[#F2E9E5]">
          <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C81035]" />
          <div className="min-w-0">
            <div className="text-[9px] font-semibold uppercase tracking-wide text-[#888888]">Instructor</div>
            <div className="truncate text-xs font-semibold text-[#171717]">
              {lesson.instructor_name || 'Unassigned'}
            </div>
            {lesson.instructor_gender && (
              <div className="text-[10px] capitalize text-[#666666]">{lesson.instructor_gender}</div>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl bg-[#FFFDFC] px-2 py-1.5 ring-1 ring-[#F2E9E5]">
          {vt === 'simulator' ? (
            <Monitor className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#171717]" />
          ) : (
            <Car className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C81035]" />
          )}
          <div className="min-w-0">
            <div className="text-[9px] font-semibold uppercase tracking-wide text-[#888888]">
              {vt === 'simulator' ? 'Simulator' : 'Vehicle'}
            </div>
            <div className="truncate text-xs font-semibold text-[#171717]">
              {vt === 'simulator' ? lesson.simulator_name || 'TBD' : lesson.fleet_no || 'Unassigned'}
            </div>
            {vt !== 'simulator' && (
              <div className="text-[10px] capitalize text-[#666666]">{lesson.vehicle_type || '—'}</div>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl bg-[#FFFDFC] px-2 py-1.5 ring-1 ring-[#F2E9E5]">
          {isPickup ? (
            <Home className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D6F42]" />
          ) : (
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#888888]" />
          )}
          <div className="min-w-0">
            <div className="text-[9px] font-semibold uppercase tracking-wide text-[#888888]">Pick-up</div>
            <div className={`text-xs font-semibold ${isPickup ? 'text-[#1D6F42]' : 'text-[#555555]'}`}>
              {isPickup ? 'Home pick-up' : 'No home pick-up'}
            </div>
            {lesson.pickup_address && (
              <div className="text-[10px] text-[#666666] break-words">{lesson.pickup_address}</div>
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
        <div className="rounded-xl border border-[#F2E9E5] bg-[#FFFDFC] px-2.5 py-1.5 text-[11px] text-[#666666]">
          Trial lesson (no enrollment / does not count toward a course)
        </div>
      ) : null}

      {lesson.cancel_reason && (
        <div className="rounded-xl bg-[#FDE8EC] px-2.5 py-1.5 text-[10px] text-[#A30C2A]">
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
  compact = false,
}) {
  return (
    <div className={`h-full rounded-2xl bg-white edrive-card-shadow ${compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'}`}>
      <div className="border-b border-[#F2E9E5] pb-2.5">
        <h3 className="text-sm font-extrabold text-[#171717]">Booked Slot</h3>
        <p className="mt-0.5 text-[11px] font-medium text-[#C81035]">{formatIstDayHeading(selectedDate)}</p>
        <p className="text-[11px] text-[#666666]">
          {dayLessons.length === 0
            ? 'No lessons booked on this date.'
            : `${dayLessons.length} booked · Times in IST`}
        </p>
      </div>

      {dayLessons.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E6DCD7] bg-[#FFFDFC] p-4 text-center text-xs text-[#888888]">
          Click a highlighted date on the calendar to inspect booked lesson details here.
        </div>
      ) : (
        <div className={`space-y-2.5 ${compact ? 'max-h-[420px] overflow-y-auto pr-0.5' : ''}`}>
          {dayLessons.map((lesson) => (
            <BookingDetailCard
              key={lesson.id}
              lesson={lesson}
              isSelected={selectedLessonId === lesson.id}
              onSelect={onSelectLesson}
              onCancel={onCancelLesson}
              isCancelling={isCancelling}
              compact={compact}
            />
          ))}
        </div>
      )}
    </div>
  );
}
