-- Add optional unique ID number and soft-delete timestamp to users
ALTER TABLE users ADD COLUMN id_number TEXT;
ALTER TABLE users ADD COLUMN deleted_at TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS ux_users_id_number ON users (id_number) WHERE id_number IS NOT NULL;
