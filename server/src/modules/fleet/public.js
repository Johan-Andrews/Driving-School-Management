import { getDb } from '../../config/db.js';

export function getVehicle(id) {
  return getDb().prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
}

export function getAvailableVehicles(from, to, vehicleType) {
  const db = getDb();
  const typeFilter = vehicleType ? ' AND v.vehicle_type = ?' : '';
  const params = vehicleType ? [from, to, vehicleType] : [from, to];
  return db.prepare(`
    SELECT v.*
    FROM vehicles v
    WHERE v.status = 'available'
      AND NOT EXISTS (
        SELECT 1 FROM vehicle_downtime d
        WHERE d.vehicle_id = v.id
          AND d.start_at < ?
          AND (d.end_at IS NULL OR d.end_at > ?)
      )
      ${typeFilter}
    ORDER BY v.fleet_no
  `).all(...params);
}
