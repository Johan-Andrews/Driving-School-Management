const IST_OFFSET_MS = 330 * 60 * 1000;

export function todayIstDate() {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function parseUtcSql(utcSql) {
  if (!utcSql) return null;
  const iso = utcSql.includes('T') ? utcSql : `${utcSql.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function utcSqlToIstDate(utcSql) {
  const d = parseUtcSql(utcSql);
  if (!d) return '';
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function utcSqlToIstTime(utcSql) {
  const d = parseUtcSql(utcSql);
  if (!d) return '';
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(11, 16);
}

export function durationMinutesBetween(startUtc, endUtc) {
  const a = parseUtcSql(startUtc);
  const b = parseUtcSql(endUtc);
  if (!a || !b) return 0;
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000));
}

export function istDateToUtcSql(dateStr, hhmm = '00:00') {
  const full = hhmm.length === 5 ? `${hhmm}:00` : hhmm;
  const ms = Date.parse(`${dateStr}T${full}Z`) - IST_OFFSET_MS;
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 19);
}

export function istDateRangeToUtcSql(startDate, endDate) {
  return {
    from: istDateToUtcSql(startDate, '00:00:00'),
    to: istDateToUtcSql(endDate, '23:59:59'),
  };
}

function dateFromYMD(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toYMD(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(dateStr, delta) {
  const d = dateFromYMD(dateStr);
  d.setUTCDate(d.getUTCDate() + delta);
  return toYMD(d);
}

export function shiftMonth(dateStr, delta) {
  const [y, m] = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return toYMD(d);
}

export function startOfWeekMonday(dateStr) {
  const d = dateFromYMD(dateStr);
  const jsDay = d.getUTCDay(); // 0=Sun..6=Sat
  const offset = jsDay === 0 ? -6 : 1 - jsDay;
  d.setUTCDate(d.getUTCDate() + offset);
  return toYMD(d);
}

export function buildWeekDays(anchorDate) {
  const start = startOfWeekMonday(anchorDate);
  const days = [];
  for (let i = 0; i < 7; i += 1) {
    const date = addDays(start, i);
    const d = dateFromYMD(date);
    days.push({
      date,
      dayNumber: d.getUTCDate(),
      weekdayShort: WEEKDAY_LABELS[i],
      inMonth: true,
    });
  }
  return days;
}

export function buildMonthGrid(anchorDate) {
  const [y, m] = anchorDate.split('-').map(Number);
  const firstOfMonth = toYMD(new Date(Date.UTC(y, m - 1, 1)));
  const lastOfMonth = toYMD(new Date(Date.UTC(y, m, 0)));
  const gridStart = startOfWeekMonday(firstOfMonth);
  const gridEnd = addDays(startOfWeekMonday(lastOfMonth), 6);

  const cells = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    const d = dateFromYMD(cursor);
    cells.push({
      date: cursor,
      dayNumber: d.getUTCDate(),
      inMonth: d.getUTCMonth() === m - 1,
    });
    cursor = addDays(cursor, 1);
  }
  return cells;
}

export function formatMonthTitle(dateStr) {
  const d = dateFromYMD(dateStr);
  return d.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatWeekTitle(anchorDate) {
  const days = buildWeekDays(anchorDate);
  const first = dateFromYMD(days[0].date);
  const last = dateFromYMD(days[6].date);
  const fmtShort = { day: 'numeric', month: 'short', timeZone: 'UTC' };
  const year = last.getUTCFullYear();
  return `${first.toLocaleDateString('en-IN', fmtShort)} – ${last.toLocaleDateString('en-IN', fmtShort)} ${year}`;
}

export function formatIstDayHeading(dateStr) {
  const d = dateFromYMD(dateStr);
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function groupLessonsByIstDate(lessons = []) {
  const map = new Map();
  for (const l of lessons) {
    const dateKey = utcSqlToIstDate(l.start_at);
    if (!dateKey) continue;
    const list = map.get(dateKey) || [];
    list.push(l);
    map.set(dateKey, list);
  }
  return map;
}

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const STATUS_META = {
  scheduled: {
    label: 'Scheduled',
    dot: 'bg-[#C81035]',
    badge: 'bg-[#FDE8EC] text-[#C81035] border-[#F3C5CE]',
    chip: 'bg-[#FDE8EC]/80 text-[#A30C2A] border-[#F3C5CE] hover:bg-[#FDE8EC]',
  },
  confirmed: {
    label: 'Confirmed',
    dot: 'bg-[#E11D48]',
    badge: 'bg-[#FCE6DC] text-[#A30C2A] border-[#F5CBB8]',
    chip: 'bg-[#FCE6DC]/90 text-[#A30C2A] border-[#F5CBB8] hover:bg-[#FCE6DC]',
  },
  in_progress: {
    label: 'In progress',
    dot: 'bg-[#D97706]',
    badge: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
    chip: 'bg-[#FEF3C7]/80 text-[#92400E] border-[#FCD34D] hover:bg-[#FEF3C7]',
  },
  completed: {
    label: 'Completed',
    dot: 'bg-[#1D6F42]',
    badge: 'bg-[#E9F7EF] text-[#1D6F42] border-[#B7E4C7]',
    chip: 'bg-[#E9F7EF] text-[#1D6F42] border-[#B7E4C7] hover:bg-[#D5F0DF]',
  },
  cancelled: {
    label: 'Cancelled',
    dot: 'bg-[#888888]',
    badge: 'bg-[#F3EFED] text-[#666666] border-[#E6DCD7]',
    chip: 'bg-[#F3EFED] text-[#666666] border-[#E6DCD7] line-through',
  },
  cancelled_late: {
    label: 'Late cancel',
    dot: 'bg-[#A30C2A]',
    badge: 'bg-[#FDE8EC] text-[#A30C2A] border-[#F3C5CE]',
    chip: 'bg-[#FDE8EC] text-[#A30C2A] border-[#F3C5CE]',
  },
  no_show: {
    label: 'No-show',
    dot: 'bg-[#171717]',
    badge: 'bg-[#171717]/10 text-[#171717] border-[#171717]/20',
    chip: 'bg-[#171717]/10 text-[#171717] border-[#171717]/20',
  },
  rescheduled: {
    label: 'Rescheduled',
    dot: 'bg-[#999999]',
    badge: 'bg-[#F3EFED] text-[#666666] border-[#E6DCD7]',
    chip: 'bg-[#FFFDFC] text-[#666666] border-[#E6DCD7]',
  },
};

export function getLessonVehicleType(lesson) {
  if (lesson.kind === 'simulator') return 'simulator';
  if (lesson.vehicle_type === 'scooter') return 'scooter';
  return 'car';
}

export const VEHICLE_BADGE = {
  car: {
    label: 'Car',
    classes: 'bg-[#FCE6DC] text-[#A30C2A] border-[#F5CBB8]',
    bar: 'bg-[#C81035]',
  },
  scooter: {
    label: 'Scooter',
    classes: 'bg-[#E9F7EF] text-[#1D6F42] border-[#B7E4C7]',
    bar: 'bg-[#1D6F42]',
  },
  simulator: {
    label: 'Sim',
    classes: 'bg-[#F3EFED] text-[#171717] border-[#E6DCD7]',
    bar: 'bg-[#171717]',
  },
};

export const KIND_LABEL = {
  driving: 'Driving',
  trial: 'Trial',
  refresher: 'Refresher',
  simulator: 'Simulator',
  test_day: 'Test day',
};
