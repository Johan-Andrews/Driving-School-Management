# Audit API (`/api/v1/audit`)

Owner-only viewer over `audit_log`. Other backend modules write entries using `server/src/modules/audit/public.js` (`recordAudit`).

## Endpoints

### `GET /api/v1/audit`
- Roles: `owner`
- Query params: `entityType`, `entityId`, `actorId`, `action`, `from`, `to`, `page` (default `1`), `pageSize` (default `25`, max `100`)
- Response `200`:
  ```json
  {
    "data": [
      {
        "id": 1,
        "actor_id": 1,
        "actor_name": "Rajesh Kulkarni",
        "actor_role": "owner",
        "action": "course.updated",
        "entity_type": "course",
        "entity_id": 2,
        "changes": { "price_paise": 780000 },
        "at": "2026-12-19 09:00:00"
      }
    ],
    "meta": { "page": 1, "pageSize": 25, "total": 1 }
  }
  ```

## Cross-module helper (`public.js`)
- `recordAudit({ actorId, action, entityType, entityId, changes })`
