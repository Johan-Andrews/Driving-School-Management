# Fleet API

Base path: `/api/v1/fleet`

## Vehicles

- `GET /vehicles` - list vehicles; owner, office staff, instructor
- `POST /vehicles` - create vehicle; owner, office staff
- `DELETE /vehicles/:id` - retire a vehicle; owner only; preserves historical records
- `DELETE /vehicles/:id?hard=true` - permanently delete only an unused vehicle with no operational history; owner only
- `PATCH /vehicles/:id/unretire` - return a retired vehicle to `available`; owner only
- `POST /vehicles/:id/incidents` - report breakdown, accident or other incident and open downtime
- `POST /vehicles/:vehicleId/incidents/:incidentId/resolve` - close downtime and return the vehicle to available

Breakdown reporting creates `vehicle_incidents` and `vehicle_downtime` in one transaction and sets the vehicle status to `broken_down`. When available, C calls B's `reassignLessonsForVehicle` public contract.

## Documents, maintenance and fuel

- `GET /vehicles/:vehicleId/documents`
- `POST /vehicles/:vehicleId/documents`
- `GET /vehicles/:vehicleId/maintenance`
- `POST /vehicles/:vehicleId/maintenance`
- `GET /vehicles/:vehicleId/fuel`
- `POST /vehicles/:vehicleId/fuel`

## Fines and reports

- `GET /fines`
- `POST /vehicles/:vehicleId/fines`
- `GET /vehicles/:vehicleId/fines`
- `GET /fines/:fineId/suspects`
- `PATCH /fines/:fineId/status`
- `GET /alerts`
- `GET /reports/running-cost`
- `GET /reports/reliability`
