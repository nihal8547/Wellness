'use strict';
const { q, tx } = require('./db');
const { E, OPTIONS } = require('./entities');
const { can, ownOnly, checkPassword, bcrypt } = require('./auth');
const { HttpError, fmtDate, qar, audit, clean, today } = require('./util');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = 50;

function entity(key) {
  const ent = Object.prototype.hasOwnProperty.call(E, key) ? E[key] : null;
  if (!ent) throw new HttpError(404, 'Not found.');
  return ent;
}
const uuidOr404 = id => { if (!UUID.test(String(id))) throw new HttpError(404, 'Not found.'); return id; };
const fieldsFor = (user, ent) => ent.fields.filter(f => !f.health || can(user, 'health', 'r'));
const likeEscape = s => s.replace(/[\\%_]/g, c => '\\' + c);

// Format one value for display, by column kind.
function cell(kind, row, key) {
  const v = row[key];
  if (kind === 'date') return fmtDate(v);
  if (kind === 'qar') return qar(v);
  if (kind === 'due') return { text: qar(v), alert: Number(v) > 0 };
  if (kind === 'followup') return { text: fmtDate(v), alert: !!row.overdue };
  return v === null || v === undefined ? '' : String(v);
}

function scopeWhere(user, ent, add) {
  if (ownOnly(user) && ent.scope) return `${ent.scope} = ANY(${add(user.dietitianIds)}::uuid[])`;
  return null;
}

// ---------- list ----------
async function list(user, key, query, { all = false } = {}) {
  const ent = entity(key);
  if (!can(user, ent.area, 'r')) throw new HttpError(403, 'You do not have access to this.');
  const p = [], where = [];
  const add = v => { p.push(v); return '$' + p.length; };
  const search = String(query.q || '').trim().slice(0, 100);
  if (search) { const s = add('%' + likeEscape(search) + '%'); where.push('(' + ent.search.map(c => `${c}::text ILIKE ${s}`).join(' OR ') + ')'); }
  if (query.filter && ent.filter && ent.filter.o.includes(query.filter)) where.push(`${ent.filter.col} = ${add(query.filter)}`);
  if (query.customer && ent.customerCol) where.push(`${ent.customerCol} = ${add(uuidOr404(query.customer))}`);
  const sc = scopeWhere(user, ent, add); if (sc) where.push(sc);
  const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const page = Math.max(1, Math.min(10000, parseInt(query.page, 10) || 1));
  const total = (await q(`SELECT count(*)::int AS n FROM ${ent.from}${w}`, p)).rows[0].n;
  const limit = all ? 10000 : PAGE;
  const rows = (await q(`SELECT ${ent.select} FROM ${ent.from}${w} ORDER BY ${ent.order} LIMIT ${limit} OFFSET ${all ? 0 : (page - 1) * PAGE}`, p)).rows;
  return {
    key, title: ent.title, one: ent.one, total, page, pages: Math.max(1, Math.ceil(total / PAGE)),
    canAdd: can(user, ent.area, 'c'), link: ent.link || 'form',
    filter: ent.filter ? { label: ent.filter.label, options: ent.filter.o, value: ent.filter.o.includes(query.filter) ? query.filter : '' } : null,
    columns: ent.columns.map(([k, l, kind]) => ({ k, l, kind: kind || 'text' })),
    rows: rows.map(r => ({ id: r.id, cells: ent.columns.map(([k, , kind]) => cell(kind, r, k)) }))
  };
}

// ---------- CSV export (server-side; safe for Excel) ----------
async function csv(user, key, query) {
  const data = await list(user, key, query, { all: true });
  const esc = v => {
    let s = typeof v === 'object' && v ? v.text : String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  return '﻿' + [data.columns.map(c => esc(c.l)).join(',')].concat(data.rows.map(r => r.cells.map(esc).join(','))).join('\r\n');
}

// ---------- read one record (scoped) ----------
async function getRecord(user, ent, id, client) {
  uuidOr404(id);
  const p = [id];
  const add = v => { p.push(v); return '$' + p.length; };
  const sc = scopeWhere(user, ent, add);
  const sql = `SELECT x.* FROM ${ent.from} WHERE x.id = $1${sc ? ' AND ' + sc : ''}`;
  const r = await (client || { query: q }).query(sql, p);
  if (!r.rows[0]) throw new HttpError(404, 'Not found.');
  return r.rows[0];
}

async function customerInScope(user, customerId, client) {
  if (!ownOnly(user)) return;
  const r = await (client || { query: q }).query('SELECT 1 FROM crm.customers WHERE id = $1 AND dietitian_id = ANY($2::uuid[])', [customerId, user.dietitianIds]);
  if (!r.rows[0]) throw new HttpError(403, 'This customer is not assigned to you.');
}

// ---------- dropdown options ----------
async function options(user, refKey, current, customerId) {
  const o = OPTIONS[refKey];
  if (refKey === 'subscriptions' && !customerId && !current) return [];
  const p = [current && UUID.test(current) ? current : null];
  if (refKey === 'subscriptions') p.push(customerId && UUID.test(customerId) ? customerId : null);
  let sql = o.sql;
  if (o.scope && ownOnly(user)) { p.push(user.dietitianIds); sql += ` AND ${o.scope} = ANY($${p.length}::uuid[])`; }
  const r = await q(`${sql} ORDER BY ${o.order} LIMIT 2000`, p);
  return r.rows.map(x => ({ v: x.id, l: x.label }));
}

// ---------- form (fields, options, values, defaults) ----------
async function form(user, key, query) {
  const ent = entity(key);
  const id = query.id || null;
  if (!can(user, ent.area, id ? 'u' : 'c') && !(id && can(user, ent.area, 'r'))) throw new HttpError(403, 'You do not have access to this.');
  const editable = can(user, ent.area, id ? 'u' : 'c');
  const day = await today();
  let rec = {};
  if (id) {
    rec = clean(await getRecord(user, ent, id));
    if (key === 'staff') rec.is_active = String(rec.is_active);
  } else {
    for (const f of ent.fields) {
      if (f.def === 'today') rec[f.k] = day.iso;
      else if (f.def === 'tomorrow') rec[f.k] = (await q("SELECT to_char(current_date + 1, 'YYYY-MM-DD') AS d")).rows[0].d;
      else if (f.def !== undefined) rec[f.k] = f.def;
    }
    await defaults(user, key, rec, query);
  }
  // values the browser sent while editing (e.g. after changing the customer) win over defaults
  if (query.values) {
    try { Object.assign(rec, pickKnown(ent, JSON.parse(String(query.values).slice(0, 20000)))); } catch { /* ignore bad JSON */ }
    if (key === 'payments' && query.changed === 'customer_id') { rec.subscription_id = ''; rec.amount_qar = ''; await defaults(user, key, rec, { customer: rec.customer_id }); }
    if (key === 'payments' && query.changed === 'subscription_id' && rec.subscription_id) await fillFromSubscription(rec);
  }
  const fields = [];
  for (const f of fieldsFor(user, ent)) {
    const out = { k: f.k, l: f.l, t: f.t, req: !!f.req, w: !!f.w, refresh: !!f.refresh, value: rec[f.k] ?? '' };
    if (f.t === 'enum') out.options = f.o.map(v => ({ v, l: v }));
    if (f.t === 'bool') out.options = f.o.map(([v, l]) => ({ v, l }));
    if (f.t === 'ref') out.options = await options(user, f.ref, rec[f.k], rec.customer_id);
    if (f.t === 'password') { out.value = ''; out.req = !id; }
    if (f.t === 'time' && out.value) out.value = String(out.value).slice(0, 5);
    out.max = f.t === 'textarea' ? 2000 : (f.max || 120);
    if (f.min !== undefined) out.min = f.min;
    if (['num', 'int'].includes(f.t)) out.max = f.max;
    fields.push(out);
  }
  return {
    key, id, editable, title: `${id ? (editable ? 'Edit' : 'View') : 'Add'} ${ent.one.toLowerCase()}`,
    subtitle: key === 'payments' && rec.invoice_no ? `Invoice ${rec.invoice_no}` : (key === 'payments' ? 'Invoice number is added when you save' : ''),
    fields,
    actions: {
      delete: !!id && can(user, ent.area, 'd'),
      convert: key === 'leads' && !!id && rec.stage !== 'Won' && can(user, 'customers', 'c') && can(user, 'leads', 'u'),
      file: key === 'customers' && !!id
    }
  };
}

function pickKnown(ent, obj) {
  const out = {};
  if (obj && typeof obj === 'object') for (const f of ent.fields) if (f.t !== 'password' && f.k in obj) out[f.k] = String(obj[f.k] ?? '').slice(0, 2000);
  return out;
}

async function fillFromSubscription(rec) {
  const r = await q('SELECT customer_id, due_qar FROM report.subscription_balance WHERE id = $1', [rec.subscription_id]);
  if (r.rows[0]) { rec.customer_id = r.rows[0].customer_id; if (r.rows[0].due_qar > 0) rec.amount_qar = r.rows[0].due_qar; }
}

// Smart defaults for new records, worked out on the server.
async function defaults(user, key, rec, query) {
  const cust = query.customer && UUID.test(query.customer) ? query.customer : null;
  if (cust && ['appointments', 'plans', 'subscriptions', 'payments'].includes(key)) rec.customer_id = cust;
  if (['appointments', 'plans'].includes(key) && rec.customer_id) {
    const r = await q('SELECT dietitian_id FROM crm.customers WHERE id = $1', [rec.customer_id]);
    if (r.rows[0] && r.rows[0].dietitian_id) rec.dietitian_id = r.rows[0].dietitian_id;
  }
  if (['customers', 'appointments', 'plans'].includes(key) && ownOnly(user) && !rec.dietitian_id && user.dietitianIds[0]) rec.dietitian_id = user.dietitianIds[0];
  if (key === 'payments' && rec.customer_id) {
    const r = await q("SELECT id, due_qar FROM report.subscription_balance WHERE customer_id = $1 AND due_qar > 0 ORDER BY starts_on LIMIT 1", [rec.customer_id]);
    if (r.rows[0]) { rec.subscription_id = r.rows[0].id; rec.amount_qar = r.rows[0].due_qar; }
  }
}

// ---------- validation: whitelist fields, check types and ranges ----------
function validate(user, ent, body, isCreate) {
  const out = {}, errors = {};
  const src = body && typeof body === 'object' ? body : {};
  for (const f of ent.fields) {
    if (f.health && !can(user, 'health', isCreate ? 'c' : 'u')) continue;
    if (!(f.k in src)) { if (isCreate && f.req && f.t !== 'password') errors[f.k] = `${f.l} is required.`; continue; }
    let v = src[f.k];
    if (v === null || v === undefined) v = '';
    if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') { errors[f.k] = 'Invalid value.'; continue; }
    v = String(v).trim();
    if (v === '') {
      if (f.req && f.t !== 'password') errors[f.k] = `${f.l} is required.`;
      else if (f.t !== 'password') out[f.k] = null;
      continue;
    }
    const max = f.t === 'textarea' ? 2000 : (f.max && !['num', 'int'].includes(f.t) ? f.max : 120);
    switch (f.t) {
      case 'text': case 'textarea':
        if (v.length > max) errors[f.k] = `Keep ${f.l} under ${max} characters.`; else out[f.k] = v; break;
      case 'email':
        if (v.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[f.k] = 'Enter a valid email.'; else out[f.k] = v.toLowerCase(); break;
      case 'tel':
        if (!/^\+?[\d\s-]{3,30}$/.test(v)) errors[f.k] = 'Enter a valid phone number.'; else out[f.k] = v; break;
      case 'int': case 'num': {
        const n = Number(v);
        if (!Number.isFinite(n) || (f.t === 'int' && !Number.isInteger(n))) { errors[f.k] = `${f.l} must be a number.`; break; }
        if ((f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) { errors[f.k] = `${f.l} must be between ${f.min} and ${f.max}.`; break; }
        out[f.k] = n; break;
      }
      case 'date': {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
        const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
        if (!m || d.getUTCMonth() !== +m[2] - 1 || +m[1] < 1900 || +m[1] > 2200) errors[f.k] = 'Enter a valid date.'; else out[f.k] = v; break;
      }
      case 'time':
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.slice(0, 5))) errors[f.k] = 'Enter a valid time.'; else out[f.k] = v.slice(0, 5); break;
      case 'enum':
        if (!f.o.includes(v)) errors[f.k] = 'Pick one of the options.'; else out[f.k] = v; break;
      case 'bool':
        if (!['true', 'false'].includes(v)) errors[f.k] = 'Pick one of the options.'; else out[f.k] = v === 'true'; break;
      case 'ref':
        if (!UUID.test(v)) errors[f.k] = 'Pick one of the options.'; else out[f.k] = v; break;
      case 'password':
        try { checkPassword(v); out.password = v; } catch (e) { errors[f.k] = e.message; } break;
    }
  }
  if (Object.keys(errors).length) throw new HttpError(400, 'Please check the highlighted fields.', errors);
  return out;
}

// Business rules that run before a save.
async function beforeSave(user, key, vals, existing, c) {
  const pick = k => (k in vals ? vals[k] : existing ? existing[k] : null);
  if (['appointments', 'plans', 'subscriptions', 'payments'].includes(key) && pick('customer_id')) await customerInScope(user, pick('customer_id'), c);
  if (key === 'customers' && ownOnly(user)) {
    if (!pick('dietitian_id') || !user.dietitianIds.includes(pick('dietitian_id'))) vals.dietitian_id = user.dietitianIds[0] || null;
    if (!vals.dietitian_id && !existing) throw new HttpError(403, 'Your login is not linked to a dietitian profile yet.');
  }
  if (key === 'subscriptions') {
    const pkg = (await c.query('SELECT days, price_qar FROM billing.packages WHERE id = $1', [pick('package_id')])).rows[0];
    if (!pkg) throw new HttpError(400, 'Pick a package.', { package_id: 'Pick a package.' });
    if (!pick('ends_on')) vals.ends_on = (await c.query("SELECT to_char($1::date + $2::int - 1, 'YYYY-MM-DD') AS d", [pick('starts_on'), pkg.days])).rows[0].d;
    if (pick('price_qar') === null || pick('price_qar') === undefined) vals.price_qar = pkg.price_qar;
    if (!existing && vals.discount_qar == null) vals.discount_qar = 0;
    if ((vals.discount_qar ?? 0) > (vals.price_qar ?? pick('price_qar'))) throw new HttpError(400, 'Discount is more than the price.', { discount_qar: 'Discount is more than the price.' });
  }
  if (key === 'payments') {
    if (pick('subscription_id')) {
      const s = (await c.query('SELECT customer_id FROM billing.subscriptions WHERE id = $1', [pick('subscription_id')])).rows[0];
      if (!s) throw new HttpError(400, 'Subscription not found.', { subscription_id: 'Subscription not found.' });
      if (s.customer_id !== pick('customer_id')) throw new HttpError(400, 'That subscription belongs to another customer.', { subscription_id: 'That subscription belongs to another customer.' });
    }
    if (!existing) vals.created_by = user.id;
  }
  if (key === 'staff') {
    if (vals.password) { vals.password_hash = await bcrypt.hash(vals.password, 12); delete vals.password; }
    else if (!existing) throw new HttpError(400, 'Set a password for the new account.', { password: 'Set a password for the new account.' });
    if (existing && existing.id === user.id && (vals.is_active === false || (vals.role && vals.role !== 'Admin')))
      throw new HttpError(400, 'You cannot deactivate yourself or remove your own Admin role.');
    if (existing && (vals.password_hash || vals.is_active === false || (vals.role && vals.role !== existing.role))) vals.token_version = existing.token_version + 1;
  }
}

async function save(user, key, id, body, ip) {
  const ent = entity(key);
  const isCreate = !id;
  if (!can(user, ent.area, isCreate ? 'c' : 'u')) throw new HttpError(403, 'You do not have access to this.');
  const vals = validate(user, ent, body, isCreate);
  return tx(async c => {
    const existing = isCreate ? null : await getRecord(user, ent, id, c);
    await beforeSave(user, key, vals, existing, c);
    const cols = Object.keys(vals);
    if (!cols.length) return { id };
    let row;
    if (isCreate) {
      row = (await c.query(`INSERT INTO ${ent.table} (${cols.map(k => `"${k}"`).join(',')}) VALUES (${cols.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`, cols.map(k => vals[k]))).rows[0];
    } else {
      row = (await c.query(`UPDATE ${ent.table} SET ${cols.map((k, i) => `"${k}" = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`, [id, ...cols.map(k => vals[k])])).rows[0];
    }
    await audit(user.id, ip, isCreate ? 'create' : 'update', key, row.id, existing, row, c);
    return { id: row.id, message: `${ent.one} saved${row.invoice_no ? ' (' + row.invoice_no + ')' : ''}.` };
  });
}

async function remove(user, key, id, ip) {
  const ent = entity(key);
  if (!can(user, ent.area, 'd')) throw new HttpError(403, 'You do not have access to this.');
  if (key === 'staff' && id === user.id) throw new HttpError(400, 'You cannot delete your own account.');
  return tx(async c => {
    const existing = await getRecord(user, ent, id, c);
    try { await c.query('SAVEPOINT del'); await c.query(`DELETE FROM ${ent.table} WHERE id = $1`, [id]); }
    catch (e) {
      if (e.code === '23503') {
        await c.query('ROLLBACK TO SAVEPOINT del');
        throw new HttpError(409, key === 'customers'
          ? 'This customer has subscriptions or payments, which are kept for your accounts. Set their status to Inactive instead.'
          : `This ${ent.one.toLowerCase()} is still used by other records, so it can't be deleted.`);
      }
      throw e;
    }
    await audit(user.id, ip, 'delete', key, id, existing, null, c);
    return { message: `${ent.one} deleted.` };
  });
}

module.exports = { list, csv, form, save, remove, entity, getRecord, customerInScope, uuidOr404, UUID };
