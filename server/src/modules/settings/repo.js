import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';

export function listSettings() {
  return getDb().prepare('SELECT key, value, description FROM school_settings ORDER BY key ASC').all();
}

export function getSetting(key) {
  return getDb().prepare('SELECT key, value, description FROM school_settings WHERE key = ?').get(key);
}

export function upsertSetting(key, value, description) {
  const db = getDb();
  if (description !== undefined) {
    db.prepare(
      `INSERT INTO school_settings (key, value, description) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, description = excluded.description`
    ).run(key, String(value), description);
  } else {
    db.prepare(
      `INSERT INTO school_settings (key, value, description) VALUES (?, ?, '')
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    ).run(key, String(value));
  }
  return getSetting(key);
}

export function listCourses() {
  return getDb().prepare('SELECT * FROM courses ORDER BY is_active DESC, price_paise ASC').all();
}

export function getCourseById(id) {
  return getDb().prepare('SELECT * FROM courses WHERE id = ?').get(Number(id));
}

export function createCourse(data) {
  const db = getDb();
  const now = utcNowSql();
  const info = db
    .prepare(
      `INSERT INTO courses (
         code, name, vehicle_type, pricing, price_paise, price_includes_gst,
         gst_rate_pct, sac_code, lessons_included, lesson_minutes, extra_lesson_price_paise,
         includes_pickup, includes_theory, simulator_sessions,
         includes_licence_help, includes_rto_booking, includes_test_day_car,
         is_active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.code,
      data.name,
      data.vehicleType,
      data.pricing,
      data.pricePaise,
      data.priceIncludesGst ? 1 : 0,
      data.gstRatePct ?? 18.0,
      data.sacCode || '999293',
      data.lessonsIncluded ?? null,
      data.lessonMinutes,
      data.extraLessonPricePaise ?? null,
      data.includesPickup ? 1 : 0,
      data.includesTheory ? 1 : 0,
      data.simulatorSessions ?? 0,
      data.includesLicenceHelp ? 1 : 0,
      data.includesRtoBooking ? 1 : 0,
      data.includesTestDayCar ? 1 : 0,
      data.isActive ?? 1,
      now,
      now
    );
  return getCourseById(info.lastInsertRowid);
}

export function updateCourse(id, fields) {
  const db = getDb();
  const map = {
    code: 'code',
    name: 'name',
    vehicleType: 'vehicle_type',
    pricing: 'pricing',
    pricePaise: 'price_paise',
    priceIncludesGst: 'price_includes_gst',
    gstRatePct: 'gst_rate_pct',
    sacCode: 'sac_code',
    lessonsIncluded: 'lessons_included',
    lessonMinutes: 'lesson_minutes',
    extraLessonPricePaise: 'extra_lesson_price_paise',
    includesPickup: 'includes_pickup',
    includesTheory: 'includes_theory',
    simulatorSessions: 'simulator_sessions',
    includesLicenceHelp: 'includes_licence_help',
    includesRtoBooking: 'includes_rto_booking',
    includesTestDayCar: 'includes_test_day_car',
    isActive: 'is_active',
  };

  const boolKeys = new Set([
    'priceIncludesGst',
    'includesPickup',
    'includesTheory',
    'includesLicenceHelp',
    'includesRtoBooking',
    'includesTestDayCar',
    'isActive',
  ]);

  const sets = [];
  const params = [];
  for (const [k, col] of Object.entries(map)) {
    if (fields[k] !== undefined) {
      sets.push(`${col} = ?`);
      if (boolKeys.has(k)) params.push(fields[k] ? 1 : 0);
      else params.push(fields[k]);
    }
  }
  if (sets.length === 0) return getCourseById(id);

  sets.push('updated_at = ?');
  params.push(utcNowSql(), Number(id));
  db.prepare(`UPDATE courses SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  return getCourseById(id);
}
