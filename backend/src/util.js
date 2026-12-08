'use strict';
const { q } = require('./db');

class HttpError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; }
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function fmtDate(s) {
  if (!s) return '';
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return `${d} ${MON[m - 1]} ${y}`;
}
const qar = n => 'QAR ' + Math.round(Number(n) || 0).toLocaleString('en-US');
const kg = n => (n === null || n === undefined ? '–' : `${Number(n).toFixed(1)} kg`);
const signedKg = n => (n === null || n === undefined ? '–' : `${n > 0 ? '+' : ''}${Number(n).toFixed(1)} kg`);
const short = n => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : n ? String(Math.round(n)) : '');

// Today's date in the business time zone, from the database clock.
async function today() {
  const { rows } = await q("SELECT to_char(current_date, 'YYYY-MM-DD') AS d, extract(dow FROM current_date)::int AS dow");
  return { iso: rows[0].d, label: `${DAYS[rows[0].dow]}, ${fmtDate(rows[0].d)}` };
}

// WhatsApp link. Qatar numbers with 8 digits get +974.
function wa(phone, text) {
  const p = String(phone || '').replace(/\D/g, '');
  if (!p) return null;
  return `https://wa.me/${p.length === 8 ? '974' + p : p}?text=${encodeURIComponent(text)}`;
}

const SECRET_KEYS = new Set(['password_hash', 'token_version', 'failed_logins', 'locked_until']);
const clean = row => (row ? Object.fromEntries(Object.entries(row).filter(([k]) => !SECRET_KEYS.has(k))) : null);

async function audit(staffId, ip, action, entity, recordId, before, after, client) {
  const run = client ? client.query.bind(client) : q;
  await run('INSERT INTO audit.log (staff_id, action, entity, record_id, before, after, ip) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [staffId, action, entity, recordId ? String(recordId) : null, before ? clean(before) : null, after ? clean(after) : null, ip || null]);
}

const pct = (v, max) => (max > 0 ? Math.round((v / max) * 1000) / 10 : 0);

module.exports = { HttpError, fmtDate, qar, kg, signedKg, short, today, wa, audit, clean, pct, MON };
