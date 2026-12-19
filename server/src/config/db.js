import { openSqlite } from '../../../db/migrate.js';
import { env } from './env.js';

let instance = null;

export function getDb(customPath) {
  if (customPath) {
    return openSqlite(customPath);
  }
  if (!instance) {
    instance = openSqlite(env.dbPath);
  }
  return instance;
}

export function setDbForTest(db) {
  instance = db;
}

export function closeDb() {
  if (instance) {
    instance.close();
    instance = null;
  }
}
