'use strict';
const { Pool, types } = require('pg');

// DATE chega como texto AAAA-MM-DD. Convertida para Date, a data de nascimento
// mudava de dia conforme o fuso horário do servidor.
types.setTypeParser(types.builtins.DATE, v => v);

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL não configurada.');
  process.exit(1);
}

const pool = new Pool({
  connectionString: url,
  ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: false } : false,
  max: 8,
});

const q = (text, params) => pool.query(text, params);
const one = async (text, params) => (await pool.query(text, params)).rows[0] || null;
const many = async (text, params) => (await pool.query(text, params)).rows;

async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await fn(client);
    await client.query('COMMIT');
    return r;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS participants (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  preferred_name TEXT,
  prize TEXT,
  school TEXT,
  phone TEXT,
  birth_date DATE,
  city TEXT,
  uf TEXT,
  sheet_submitted_at TEXT,
  original JSONB NOT NULL DEFAULT '{}',
  password_hash TEXT,
  privacy_ack_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  stage INT NOT NULL DEFAULT 1,
  referral TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  first_login_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS responses (
  participant_id INT PRIMARY KEY REFERENCES participants(id) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'nao_iniciado',
  started_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS notes (
  id SERIAL PRIMARY KEY,
  participant_id INT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS events (
  id SERIAL PRIMARY KEY,
  participant_id INT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  detail JSONB NOT NULL DEFAULT '{}',
  actor TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_participant ON events(participant_id, created_at DESC);
CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  user_id INT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS challenge_submissions (
  participant_id INT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  challenge TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  github_user TEXT,
  repo_url TEXT,
  live_url TEXT,
  submitted_at TIMESTAMPTZ,
  github_status TEXT,
  github_commit_sha TEXT,
  github_error TEXT,
  github_synced_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (participant_id, challenge)
);
ALTER TABLE challenge_submissions ADD COLUMN IF NOT EXISTS github_status TEXT;
ALTER TABLE challenge_submissions ADD COLUMN IF NOT EXISTS github_commit_sha TEXT;
ALTER TABLE challenge_submissions ADD COLUMN IF NOT EXISTS github_error TEXT;
ALTER TABLE challenge_submissions ADD COLUMN IF NOT EXISTS github_synced_at TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS challenge_files (
  participant_id INT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  challenge TEXT NOT NULL,
  path TEXT NOT NULL,
  content BYTEA NOT NULL,
  size_bytes INT NOT NULL,
  sha256 TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (participant_id, challenge, path)
);
CREATE TABLE IF NOT EXISTS challenge_materials (
  challenge TEXT NOT NULL,
  kind TEXT NOT NULL,
  path TEXT NOT NULL,
  content BYTEA NOT NULL,
  size_bytes INT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (challenge, kind, path)
);
CREATE TABLE IF NOT EXISTS audit (
  id SERIAL PRIMARY KEY,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  participant_id INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

async function migrate() {
  await pool.query(SCHEMA);
}

module.exports = { pool, q, one, many, tx, migrate };
