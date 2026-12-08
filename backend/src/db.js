'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { Pool, types } = require('pg');
const config = require('./config');

// Keep dates as 'YYYY-MM-DD' strings (no time zone shifts), numbers as numbers.
types.setTypeParser(1082, v => v);                 // date
types.setTypeParser(1700, v => (v === null ? null : Number(v)));   // numeric
types.setTypeParser(20, v => (v === null ? null : Number(v)));     // bigint (counts)

const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30000,
  options: `-c timezone=${config.timezone} -c statement_timeout=10000`
});

const q = (text, params) => pool.query(text, params);

async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// Apply every .sql file in db/migrations once, in name order, under an advisory lock.
async function migrate() {
  const dir = path.resolve(__dirname, '../../db/migrations');
  const files = fs.readdirSync(dir).filter(f => /^\d+_[\w-]+\.sql$/.test(f)).sort();
  await tx(async c => {
    await c.query('SELECT pg_advisory_xact_lock(727274)');
    await c.query('CREATE TABLE IF NOT EXISTS public.schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await c.query('SELECT name FROM public.schema_migrations')).rows.map(r => r.name));
    for (const f of files) {
      if (done.has(f)) continue;
      await c.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      await c.query('INSERT INTO public.schema_migrations (name) VALUES ($1)', [f]);
      console.log(`migration applied: ${f}`);
    }
  });
}

async function seedSample() {
  const { rows } = await q('SELECT count(*)::int AS n FROM crm.customers');
  if (rows[0].n > 0) return;
  const file = path.resolve(__dirname, '../../db/seed/sample.sql');
  await tx(c => c.query(fs.readFileSync(file, 'utf8')));
  console.log('sample data loaded');
}

module.exports = { pool, q, tx, migrate, seedSample };
