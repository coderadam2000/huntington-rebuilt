'use strict';
// Postgres: one small pool, schema files applied in order (db/NNN-*.sql), each once.
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

function open(url, max) {
  const pool = new Pool({ connectionString: url, max: max || 6, idleTimeoutMillis: 30000 });
  pool.on('error', (e) => console.error('[db]', e.message));
  const db = {
    pool,
    q: (text, params) => pool.query(text, params),
    one: async (text, params) => (await pool.query(text, params)).rows[0] || null,
    all: async (text, params) => (await pool.query(text, params)).rows,
    async tx(fn) {
      const c = await pool.connect();
      try { await c.query('BEGIN'); const r = await fn({ q: (t, p) => c.query(t, p), one: async (t, p) => (await c.query(t, p)).rows[0] || null, all: async (t, p) => (await c.query(t, p)).rows }); await c.query('COMMIT'); return r; }
      catch (e) { try { await c.query('ROLLBACK'); } catch (x) {} throw e; }
      finally { c.release(); }
    },
    async migrate() {
      await pool.query('CREATE SCHEMA IF NOT EXISTS grapevine');
      await pool.query('CREATE TABLE IF NOT EXISTS grapevine.migrations (name text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())');
      const done = new Set((await pool.query('SELECT name FROM grapevine.migrations')).rows.map((r) => r.name));
      const dir = path.join(__dirname, '..', 'db');
      for (const f of fs.readdirSync(dir).filter((x) => /^\d{3}-.*\.sql$/.test(x)).sort()) {
        if (done.has(f)) continue;
        await db.tx(async (t) => { await t.q(fs.readFileSync(path.join(dir, f), 'utf8')); await t.q('INSERT INTO grapevine.migrations(name) VALUES ($1)', [f]); });
      }
    },
    close: () => pool.end()
  };
  return db;
}
module.exports = { open };
