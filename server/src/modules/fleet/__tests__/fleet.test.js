import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openSqlite } from '../../../../../db/migrate.js';
import { setDbForTest } from '../../../config/db.js';
import { createApp } from '../../../app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../../../../db/migrations');

describe('Fleet API', () => {
  let db;
  let app;
  let agent;

  beforeEach(async () => {
    db = openSqlite(':memory:');
    for (const file of ['001_schema.sql', '002_seed.sql', '003_member_d_fields.sql', '004_dev_data.sql', '007_enquiry_followup_template.sql', '008_notifications_system.sql']) {
      db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }
    setDbForTest(db);
    app = await createApp();
    agent = request.agent(app);

    const login = await agent
      .post('/api/v1/auth/login')
      .send({ identifier: 'owner@firstgear.in', password: 'FirstGear@123' });
    expect(login.status).toBe(200);
  });

  afterEach(() => {
    db.close();
  });

  it('unretires a retired vehicle to available', async () => {
    await agent.delete('/api/v1/fleet/vehicles/3');

    const unretired = await agent.patch('/api/v1/fleet/vehicles/3/unretire');
    expect(unretired.status).toBe(200);
    expect(unretired.body.data.status).toBe('available');

    const vehicle = db.prepare('SELECT status FROM vehicles WHERE id = 3').get();
    expect(vehicle.status).toBe('available');
  });

  it('deletes an unused vehicle and protects referenced vehicles', async () => {
    const created = await agent.post('/api/v1/fleet/vehicles').send({
      fleetNo: 'Scooter 99', registrationNo: 'MH12ZZ0099', vehicleType: 'scooter',
      make: 'Test', model: 'Demo', transmission: 'automatic', fuelType: 'petrol', odometerKm: 100,
    });
    expect(created.status).toBe(201);

    const deleted = await agent.delete(`/api/v1/fleet/vehicles/${created.body.data.id}?hard=true`);
    expect(deleted.status).toBe(200);

    const referenced = await agent.delete('/api/v1/fleet/vehicles/1?hard=true');
    expect(referenced.status).toBe(409);
  });

  it('adds and retires a vehicle', async () => {
    const created = await agent.post('/api/v1/fleet/vehicles').send({
      fleetNo: 'Car 99', registrationNo: 'MH12ZZ0099', vehicleType: 'car',
      make: 'Test', model: 'Demo', transmission: 'manual', fuelType: 'petrol',
      isDualControl: true, odometerKm: 100,
    });
    expect(created.status).toBe(201);

    const retired = await agent.delete(`/api/v1/fleet/vehicles/${created.body.data.id}`);
    expect(retired.status).toBe(200);
    expect(retired.body.data.status).toBe('retired');

    const active = await agent.get('/api/v1/fleet/vehicles');
    expect(active.body.data.some((vehicle) => vehicle.id === created.body.data.id)).toBe(true);
  });

  it('manages vehicle documents, maintenance, fuel and cost reports', async () => {
    const document = await agent.post('/api/v1/fleet/vehicles/2/documents').send({
      docType: 'puc', docNumber: 'PUC-7', expiresOn: '2027-01-01', costPaise: 50000,
    });
    expect(document.status).toBe(201);

    const maintenance = await agent.post('/api/v1/fleet/vehicles/2/maintenance').send({
      kind: 'service', status: 'done', performedOn: '2026-12-19', odometerKm: 42000,
      costPaise: 125000, nextDueOn: '2027-06-19', nextDueKm: 47000,
    });
    expect(maintenance.status).toBe(201);

    const fuel = await agent.post('/api/v1/fleet/vehicles/2/fuel').send({
      filledAt: '2026-12-19 09:00:00', litres: 28.5, costPaise: 285000, odometerKm: 42100,
    });
    expect(fuel.status).toBe(201);

    const alerts = await agent.get('/api/v1/fleet/alerts');
    expect(alerts.status).toBe(200);

    const running = await agent.get('/api/v1/fleet/reports/running-cost');
    expect(running.status).toBe(200);
    expect(running.body.data.some((row) => row.vehicle_id === 2)).toBe(true);

    const reliability = await agent.get('/api/v1/fleet/reports/reliability');
    expect(reliability.status).toBe(200);
  });

  it('creates a fine, exposes suspects and records payment', async () => {
    const created = await agent.post('/api/v1/fleet/vehicles/2/fines').send({
      challanNo: 'CH-2026-007', offence: 'Red light violation', location: 'Paud Road',
      offenceAt: '2026-12-19 10:30:00', amountPaise: 500000,
    });
    expect(created.status).toBe(201);

    const suspects = await agent.get(`/api/v1/fleet/fines/${created.body.data.id}/suspects`);
    expect(suspects.status).toBe(200);

    const paid = await agent.patch(`/api/v1/fleet/fines/${created.body.data.id}/status`).send({
      status: 'paid', paidBy: 'office', paidOn: '2026-12-20', recoveredFromInstructor: true,
    });
    expect(paid.status).toBe(200);
  });

  it('reassigns an affected lesson through the scheduling public contract', async () => {
    const startAt = '2026-12-25 03:30:00';
    db.prepare(`
      INSERT INTO lessons (id, learner_id, instructor_id, vehicle_id, kind, status, start_at, end_at)
      VALUES (20, 1, 1, 2, 'driving', 'scheduled', ?, '2026-12-25 04:15:00')
    `).run(startAt);

    const breakdown = await agent
      .post('/api/v1/fleet/vehicles/2/incidents')
      .send({ kind: 'breakdown', description: 'Engine failure' });

    expect(breakdown.status).toBe(201);
    const reassigned = db.prepare('SELECT vehicle_id FROM lessons WHERE id = 20').get();
    expect(reassigned.vehicle_id).not.toBe(2);
  });

  it('lists vehicles and opens incident downtime for a breakdown', async () => {
    const vehicles = await agent.get('/api/v1/fleet/vehicles');
    expect(vehicles.status).toBe(200);
    expect(vehicles.body.data.some((vehicle) => vehicle.fleet_no === 'Car 7')).toBe(true);

    const breakdown = await agent
      .post('/api/v1/fleet/vehicles/2/incidents')
      .send({ kind: 'breakdown', description: "Won't start" });

    expect(breakdown.status).toBe(201);
    expect(breakdown.body.data.status).toBe('broken_down');

    const incident = db.prepare('SELECT * FROM vehicle_incidents WHERE vehicle_id = 2 ORDER BY id DESC LIMIT 1').get();
    const downtime = db.prepare('SELECT * FROM vehicle_downtime WHERE incident_id = ?').get(incident.id);
    expect(downtime).toBeTruthy();
    expect(downtime.end_at).toBeNull();
  });
});
