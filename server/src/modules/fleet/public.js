import { getDb } from '../../config/db.js';

export function getVehicle(id) {
  return getDb().prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
}
