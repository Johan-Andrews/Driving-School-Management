import { getDb } from '../../config/db.js';
import { conflict } from '../../shared/errors.js';

export function listVehicles() {
  return getDb().prepare('SELECT * FROM vehicles ORDER BY fleet_no').all();
}

export function getVehicle(id) {
  return getDb().prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
}

export function createVehicle(input) {
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO vehicles (
      fleet_no, registration_no, vehicle_type, make, model,
      transmission, fuel_type, is_dual_control, odometer_km
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    input.fleetNo,
    input.registrationNo,
    input.vehicleType,
    input.make || null,
    input.model || null,
    input.transmission || null,
    input.fuelType || null,
    input.isDualControl ? 1 : 0,
    input.odometerKm ?? null,
  );
  return getVehicle(result.lastInsertRowid);
}

export function deleteVehicle(id) {
  const db = getDb();
  const references = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM lessons WHERE vehicle_id = ?) AS lessons,
      (SELECT COUNT(*) FROM vehicle_documents WHERE vehicle_id = ?) AS documents,
      (SELECT COUNT(*) FROM vehicle_maintenance WHERE vehicle_id = ?) AS maintenance,
      (SELECT COUNT(*) FROM fuel_logs WHERE vehicle_id = ?) AS fuel_logs,
      (SELECT COUNT(*) FROM vehicle_incidents WHERE vehicle_id = ?) AS incidents,
      (SELECT COUNT(*) FROM traffic_fines WHERE vehicle_id = ?) AS fines,
      (SELECT COUNT(*) FROM vehicle_downtime WHERE vehicle_id = ?) AS downtime
  `).get(id, id, id, id, id, id, id);

  const hasReferences = Object.values(references).some((count) => count > 0);
  if (hasReferences) {
    throw conflict('Vehicle has operational history and cannot be deleted; retire it instead');
  }

  db.prepare('DELETE FROM vehicles WHERE id = ?').run(id);
  return { id, deleted: true };
}

export function unretireVehicle(id) {
  const db = getDb();
  const vehicle = getVehicle(id);
  if (!vehicle) return null;
  if (vehicle.status !== 'retired') {
    throw conflict('Only retired vehicles can be unretired');
  }

  db.prepare("UPDATE vehicles SET status = 'available', updated_at = datetime('now') WHERE id = ?")
    .run(id);
  return getVehicle(id);
}

export function retireVehicle(id) {
  const db = getDb();
  db.prepare("UPDATE vehicles SET status = 'retired', updated_at = datetime('now') WHERE id = ?")
    .run(id);
  return getVehicle(id);
}

export function createBreakdownIncident(vehicleId, input, actorId) {
  const db = getDb();
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);

  return db.transaction(() => {
    const incident = db.prepare(`
      INSERT INTO vehicle_incidents (vehicle_id, kind, reported_by, reported_at, description)
      VALUES (?, ?, ?, ?, ?)
    `).run(vehicleId, input.kind, actorId || null, now, input.description || null);

    db.prepare(`
      INSERT INTO vehicle_downtime (vehicle_id, start_at, reason, incident_id)
      VALUES (?, ?, ?, ?)
    `).run(vehicleId, now, input.description || null, incident.lastInsertRowid);

    db.prepare("UPDATE vehicles SET status = 'broken_down', updated_at = ? WHERE id = ?")
      .run(now, vehicleId);

    const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicleId);
    return {
      ...vehicle,
      incidentId: incident.lastInsertRowid,
      incidentStartedAt: now,
    };
  })();
}

export function createVehicleDocument(vehicleId, input, actorId) {
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO vehicle_documents (
      vehicle_id, doc_type, doc_number, provider, issued_on, expires_on, cost_paise, file_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(vehicleId, input.docType, input.docNumber || null, input.provider || null,
    input.issuedOn || null, input.expiresOn || null, input.costPaise ?? null, input.fileUrl || null);
  return db.prepare('SELECT * FROM vehicle_documents WHERE id = ?').get(result.lastInsertRowid);
}

export function listVehicleDocuments(vehicleId) {
  return getDb().prepare('SELECT * FROM vehicle_documents WHERE vehicle_id = ? ORDER BY expires_on DESC')
    .all(vehicleId);
}

export function createMaintenance(vehicleId, input, actorId) {
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO vehicle_maintenance (
      vehicle_id, kind, status, scheduled_on, performed_on, odometer_km,
      vendor, description, cost_paise, next_due_on, next_due_km, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(vehicleId, input.kind, input.status, input.scheduledOn || null, input.performedOn || null,
    input.odometerKm ?? null, input.vendor || null, input.description || null,
    input.costPaise ?? null, input.nextDueOn || null, input.nextDueKm ?? null, actorId || null);
  return db.prepare('SELECT * FROM vehicle_maintenance WHERE id = ?').get(result.lastInsertRowid);
}

export function listMaintenance(vehicleId) {
  return getDb().prepare('SELECT * FROM vehicle_maintenance WHERE vehicle_id = ? ORDER BY created_at DESC')
    .all(vehicleId);
}

export function createFuelLog(vehicleId, input, actorId) {
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO fuel_logs (vehicle_id, filled_at, litres, cost_paise, odometer_km, filled_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(vehicleId, input.filledAt, input.litres, input.costPaise,
    input.odometerKm ?? null, actorId || null);
  return db.prepare('SELECT * FROM fuel_logs WHERE id = ?').get(result.lastInsertRowid);
}

export function listFuelLogs(vehicleId) {
  return getDb().prepare('SELECT * FROM fuel_logs WHERE vehicle_id = ? ORDER BY filled_at DESC')
    .all(vehicleId);
}

export function listVehicleAlerts() {
  return getDb().prepare('SELECT * FROM v_vehicle_alerts ORDER BY due_on').all();
}

export function createFine(vehicleId, input) {
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO traffic_fines (
      vehicle_id, challan_no, offence, location, offence_at, amount_paise,
      due_on, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(vehicleId, input.challanNo || null, input.offence || null, input.location || null,
    input.offenceAt, input.amountPaise, input.dueOn || null, input.notes || null);
  return db.prepare('SELECT * FROM traffic_fines WHERE id = ?').get(result.lastInsertRowid);
}

export function listFines(vehicleId) {
  const db = getDb();
  const sql = vehicleId
    ? 'SELECT * FROM traffic_fines WHERE vehicle_id = ? ORDER BY offence_at DESC'
    : 'SELECT * FROM traffic_fines ORDER BY offence_at DESC';
  return vehicleId ? db.prepare(sql).all(vehicleId) : db.prepare(sql).all();
}

export function getFine(id) {
  return getDb().prepare('SELECT * FROM traffic_fines WHERE id = ?').get(id);
}

export function listFineSuspects(fineId) {
  return getDb().prepare('SELECT * FROM v_fine_suspects WHERE fine_id = ?').all(fineId);
}

export function updateFine(id, input) {
  const db = getDb();
  db.prepare(`
    UPDATE traffic_fines
    SET status = ?, lesson_id = ?, driver_user_id = ?, paid_on = ?,
        paid_by = ?, recovered_from_instructor = ?
    WHERE id = ?
  `).run(input.status, input.lessonId || null, input.driverUserId || null,
    input.paidOn || null, input.paidBy || null, input.recoveredFromInstructor ? 1 : 0, id);
  return getFine(id);
}

export function listRunningCost() {
  return getDb().prepare('SELECT * FROM v_vehicle_running_cost ORDER BY month DESC, vehicle_id').all();
}

export function listReliability() {
  return getDb().prepare('SELECT * FROM v_vehicle_reliability ORDER BY fleet_no').all();
}

export function resolveIncident(vehicleId, incidentId, resolvedAt) {
  const db = getDb();
  const resolved = resolvedAt || new Date().toISOString().replace('T', ' ').slice(0, 19);

  return db.transaction(() => {
    db.prepare('UPDATE vehicle_incidents SET resolved_at = ? WHERE id = ? AND vehicle_id = ?')
      .run(resolved, incidentId, vehicleId);
    db.prepare('UPDATE vehicle_downtime SET end_at = ? WHERE incident_id = ? AND end_at IS NULL')
      .run(resolved, incidentId);
    db.prepare("UPDATE vehicles SET status = 'available', updated_at = ? WHERE id = ?")
      .run(resolved, vehicleId);
  })();
}
