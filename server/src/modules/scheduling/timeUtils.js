const IST_OFFSET_MS = 330 * 60 * 1000;

export function parseUtcSql(utcSql) {
  return new Date(utcSql.replace(' ', 'T') + 'Z');
}

export function toUtcSql(date) {
  return date.toISOString().replace('T', ' ').slice(0, 19);
}

export function nowUtcSql() {
  return toUtcSql(new Date());
}

export function addMinutesUtcSql(utcSql, minutes) {
  const d = parseUtcSql(utcSql);
  return toUtcSql(new Date(d.getTime() + minutes * 60 * 1000));
}

export function hoursBetweenUtcSql(fromUtcSql, toUtcSql) {
  const ms = parseUtcSql(toUtcSql).getTime() - parseUtcSql(fromUtcSql).getTime();
  return ms / (60 * 60 * 1000);
}

/**
 * Convert an IST date ('YYYY-MM-DD') and time ('HH:MM' or 'HH:MM:SS') to UTC SQL format.
 */
export function istToUtcSql(istDate, istTime) {
  const fullTime = istTime.length === 5 ? `${istTime}:00` : istTime;
  const istAsUtcMs = Date.parse(`${istDate}T${fullTime}Z`);
  return toUtcSql(new Date(istAsUtcMs - IST_OFFSET_MS));
}

/**
 * Convert UTC SQL string into IST parts: { date, time, weekday (1=Mon..7=Sun), minutesOfDay }
 */
export function utcSqlToIstParts(utcSql) {
  const istMs = parseUtcSql(utcSql).getTime() + IST_OFFSET_MS;
  const d = new Date(istMs);
  const date = d.toISOString().slice(0, 10);
  const time = d.toISOString().slice(11, 19);
  const jsDay = d.getUTCDay(); // 0=Sun..6=Sat
  const weekday = jsDay === 0 ? 7 : jsDay; // ISO 1=Mon..7=Sun
  const minutesOfDay = d.getUTCHours() * 60 + d.getUTCMinutes();
  return { date, time, weekday, minutesOfDay };
}

export function istDayBoundsUtc(istDate) {
  return {
    dayStartUtc: istToUtcSql(istDate, '00:00:00'),
    dayEndUtc: istToUtcSql(istDate, '23:59:59'),
  };
}

export function minutesFromHHMM(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function formatHHMM(totalMinutes) {
  const h = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const m = String(totalMinutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

