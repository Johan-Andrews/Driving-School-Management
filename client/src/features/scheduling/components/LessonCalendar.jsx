import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import {
  STATUS_META,
  VEHICLE_BADGE,
  WEEKDAY_LABELS,
  buildMonthGrid,
  buildWeekDays,
  formatMonthTitle,
  formatWeekTitle,
  getLessonVehicleType,
  todayIstDate,
  utcSqlToIstTime,
} from '../calendarUtils.js';

export function LessonCalendar({
  viewMode,
  onViewModeChange,
  anchorDate,
  selectedDate,
  selectedLessonId,
  lessonsByDate,
  isLoading,
  onPrev,
  onNext,
  onToday,
  onSelectDate,
  onSelectLesson,
}) {
  const today = todayIstDate();
  const title = viewMode === 'month' ? formatMonthTitle(anchorDate) : formatWeekTitle(anchorDate);
  const monthCells = viewMode === 'month' ? buildMonthGrid(anchorDate) : [];
  const weekDays = viewMode === 'week' ? buildWeekDays(anchorDate) : [];

  return (
    <div className="overflow-hidden rounded-2xl bg-white edrive-card-shadow">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2E9E5] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 shrink-0 text-[#C81035]" />
          <h2 className="text-base font-extrabold text-[#171717] sm:text-lg">{title}</h2>
          {isLoading && (
            <span className="ml-1 rounded-full bg-[#FCE6DC] px-2.5 py-0.5 text-[11px] font-semibold text-[#C81035]">
              Syncing…
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Month / Week segmented toggle */}
          <div className="inline-flex rounded-full border border-[#E6DCD7] bg-[#FFFDFC] p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onViewModeChange('month')}
              className={`rounded-full px-3.5 py-1.5 transition ${
                viewMode === 'month'
                  ? 'bg-[#C81035] text-white shadow-sm'
                  : 'text-[#666666] hover:text-[#171717]'
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('week')}
              className={`rounded-full px-3.5 py-1.5 transition ${
                viewMode === 'week'
                  ? 'bg-[#C81035] text-white shadow-sm'
                  : 'text-[#666666] hover:text-[#171717]'
              }`}
            >
              Week
            </button>
          </div>

          {/* Navigation */}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={onPrev}
              aria-label={`Previous ${viewMode}`}
              className="rounded-full border border-[#E6DCD7] p-1.5 text-[#666666] hover:bg-[#FCE6DC]/60 hover:text-[#C81035]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToday}
              className="rounded-full bg-[#FCE6DC] px-3 py-1.5 text-xs font-semibold text-[#C81035] hover:bg-[#F5CBB8]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label={`Next ${viewMode}`}
              className="rounded-full border border-[#E6DCD7] p-1.5 text-[#666666] hover:bg-[#FCE6DC]/60 hover:text-[#C81035]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Month View */}
      {viewMode === 'month' && (
        <div>
          <div className="grid grid-cols-7 border-b border-[#F2E9E5] bg-[#FFFDFC] text-center text-[11px] font-semibold uppercase tracking-wide text-[#666666]">
            {WEEKDAY_LABELS.map((wd) => (
              <div key={wd} className="py-2">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#F5ECE8]">
            {monthCells.map((cell) => {
              const dayLessons = lessonsByDate.get(cell.date) || [];
              const hasLessons = dayLessons.length > 0;
              const isSelected = cell.date === selectedDate;
              const isToday = cell.date === today;

              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => onSelectDate(cell.date)}
                  className={`group relative flex min-h-[70px] flex-col p-1.5 text-left transition sm:min-h-[96px] sm:p-2 ${
                    isSelected
                      ? 'z-10 bg-[#FDE8EC]/70 ring-2 ring-inset ring-[#C81035]'
                      : hasLessons
                        ? cell.inMonth
                          ? 'bg-[#FCE6DC]/35 hover:bg-[#FCE6DC]/60'
                          : 'bg-[#FFFDFC] hover:bg-[#FCE6DC]/30'
                        : cell.inMonth
                          ? 'bg-white hover:bg-[#FFFDFC]'
                          : 'bg-[#FAF6F4] hover:bg-[#FCE6DC]/25'
                  }`}
                >
                  {/* Day number + booked count badge */}
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        isToday
                          ? 'bg-[#C81035] text-white'
                          : isSelected
                            ? 'text-[#C81035]'
                            : cell.inMonth
                              ? 'text-[#171717]'
                              : 'text-[#AAAAAA]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {hasLessons && (
                      <span className="rounded-full bg-[#FCE6DC] px-1.5 py-0.5 text-[10px] font-bold text-[#C81035]">
                        {dayLessons.length}
                      </span>
                    )}
                  </div>

                  {/* Mobile compact dots */}
                  {hasLessons && (
                    <div className="mt-1.5 flex flex-wrap gap-1 sm:hidden">
                      {dayLessons.slice(0, 4).map((l) => {
                        const st = STATUS_META[l.status] || STATUS_META.scheduled;
                        return (
                          <span
                            key={l.id}
                            className={`h-2 w-2 rounded-full ${st.dot}`}
                            title={`${utcSqlToIstTime(l.start_at)} ${st.label}`}
                          />
                        );
                      })}
                      {dayLessons.length > 4 && (
                        <span className="text-[9px] font-bold text-[#666666]">+{dayLessons.length - 4}</span>
                      )}
                    </div>
                  )}

                  {/* Desktop lesson pills (status + vehicle type) */}
                  {hasLessons && (
                    <div className="mt-1.5 hidden w-full space-y-1 sm:block">
                      {dayLessons.slice(0, 2).map((l) => {
                        const st = STATUS_META[l.status] || STATUS_META.scheduled;
                        const vt = getLessonVehicleType(l);
                        const vb = VEHICLE_BADGE[vt];
                        const isPicked = selectedLessonId === l.id;
                        return (
                          <div
                            key={l.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectLesson(l);
                            }}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                e.stopPropagation();
                                onSelectLesson(l);
                              }
                            }}
                            className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition ${
                              isPicked ? 'ring-1 ring-[#C81035]' : ''
                            } ${st.chip}`}
                          >
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${st.dot}`} />
                            <span className="truncate font-semibold">{utcSqlToIstTime(l.start_at)}</span>
                            <span className={`ml-auto shrink-0 rounded px-1 text-[9px] font-bold ${vb.classes}`}>
                              {vb.label}
                            </span>
                          </div>
                        );
                      })}
                      {dayLessons.length > 2 && (
                        <div className="pl-1 text-[10px] font-semibold text-[#C81035]">
                          +{dayLessons.length - 2} more
                        </div>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 divide-y divide-[#F2E9E5] sm:grid-cols-2 lg:grid-cols-7 lg:divide-x lg:divide-y-0">
          {weekDays.map((day) => {
            const dayLessons = lessonsByDate.get(day.date) || [];
            const isSelected = day.date === selectedDate;
            const isToday = day.date === today;

            return (
              <div
                key={day.date}
                onClick={() => onSelectDate(day.date)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDate(day.date);
                  }
                }}
                className={`flex min-h-[120px] flex-col p-2.5 text-left transition cursor-pointer lg:min-h-[260px] ${
                  isSelected
                    ? 'bg-[#FDE8EC]/70 ring-2 ring-inset ring-[#C81035]'
                    : dayLessons.length > 0
                      ? 'bg-[#FCE6DC]/30 hover:bg-[#FCE6DC]/55'
                      : 'bg-white hover:bg-[#FFFDFC]'
                }`}
              >
                <div className="mb-2 flex items-center justify-between border-b border-[#F2E9E5] pb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase text-[#666666]">
                      {day.weekdayShort}
                    </span>
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        isToday ? 'bg-[#C81035] text-white' : 'text-[#171717]'
                      }`}
                    >
                      {day.dayNumber}
                    </span>
                  </div>
                  {dayLessons.length > 0 && (
                    <span className="rounded-full bg-[#FCE6DC] px-1.5 py-0.5 text-[10px] font-bold text-[#C81035]">
                      {dayLessons.length}
                    </span>
                  )}
                </div>

                {dayLessons.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center text-[11px] text-[#BBBBBB]">
                    No bookings
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {dayLessons.map((l) => {
                      const st = STATUS_META[l.status] || STATUS_META.scheduled;
                      const vt = getLessonVehicleType(l);
                      const vb = VEHICLE_BADGE[vt];
                      const isPicked = selectedLessonId === l.id;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectLesson(l);
                          }}
                          className={`w-full rounded-xl border p-2 text-left transition ${
                            isPicked ? 'ring-2 ring-[#C81035] border-[#C81035]' : ''
                          } ${st.chip}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold">{utcSqlToIstTime(l.start_at)}</span>
                            <span className={`rounded border px-1 text-[9px] font-bold ${vb.classes}`}>
                              {vb.label}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] font-semibold text-[#171717]">
                            {l.learner_name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-[10px] opacity-85">
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            <span className="truncate">{st.label}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F2E9E5] bg-[#FFFDFC] px-4 py-2.5 text-[11px] text-[#666666]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-[#171717]">Status:</span>
          {['scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled_late', 'no_show', 'cancelled'].map((key) => (
            <span key={key} className="inline-flex items-center gap-1">
              <span className={`h-2 w-2 rounded-full ${STATUS_META[key].dot}`} />
              {STATUS_META[key].label}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#171717]">Vehicle:</span>
          {Object.entries(VEHICLE_BADGE).map(([key, v]) => (
            <span key={key} className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${v.classes}`}>
              {v.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
