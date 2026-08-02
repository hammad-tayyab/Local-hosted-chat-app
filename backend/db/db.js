import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, '..', 'conversations.db');

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
db.exec(schema);

// Column migrations — wrapped in try/catch since these fail if already applied
const migrations = [
  'ALTER TABLE messages ADD COLUMN images TEXT',
  `CREATE TABLE IF NOT EXISTS model_usage (
    model_name TEXT PRIMARY KEY,
    total_tokens INTEGER NOT NULL DEFAULT 0,
    total_requests INTEGER NOT NULL DEFAULT 0,
    total_eval_duration_ns INTEGER NOT NULL DEFAULT 0,
    last_used DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS model_settings (
    model_name TEXT PRIMARY KEY,
    temperature REAL DEFAULT 0.7,
    num_predict INTEGER DEFAULT 500,
    top_p REAL DEFAULT 0.95,
    top_k INTEGER DEFAULT 40,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
];

for (const sql of migrations) {
  try {
    db.exec(sql);
  } catch {
    // Already applied
  }
}

try {
  db.exec(`SELECT temperature FROM model_settings LIMIT 1`);
} catch {
  db.exec(`CREATE TABLE IF NOT EXISTS model_settings (
    model_name TEXT PRIMARY KEY,
    temperature REAL DEFAULT 0.7,
    num_predict INTEGER DEFAULT 500,
    top_p REAL DEFAULT 0.95,
    top_k INTEGER DEFAULT 40,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
}

try {
  db.exec(`SELECT key FROM app_settings LIMIT 1`);
} catch {
  db.exec(`CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
}

export default db;
