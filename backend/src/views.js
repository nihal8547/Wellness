'use strict';
// Read-only screens: dashboard, reports, customer file, navigation. All numbers are worked out here.
const { q, tx } = require('./db');
const { can, ownOnly } = require('./auth');
const { E } = require('./entities');
const { getRecord, customerInScope, uuidOr404, list } = require('./crud');
const { HttpError, fmtDate, qar, kg, signedKg, short, today, wa, audit, pct, MON } = require('./util');

const NAV = [['dashboard', 'Dashboard'], ['customers', 'Customers'], ['appointments', 'Appointments'], ['dietitians', 'Dietitians'],
  ['plans', 'Meal plans'], ['leads', 'Leads'], ['packages', 'Packages'], ['subscriptions', 'Subscriptions'], ['payments', 'Payments'],
  ['reports', 'Reports'], ['staff', 'Staff'], ['audit', 'Audit log']];

async function me(user) {
  const counts = {};
  const scoped = ownOnly(user);
  const c = (await q(`SELECT
      (SELECT count(*) FROM crm.customers WHERE NOT $1 OR dietitian_id = ANY($2::uuid[])) AS customers,
      (SELECT count(*) FROM crm.appointments a JOIN crm.customers c ON c.id = a.customer_id
        WHERE a.starts_on = current_date AND a.status = 'Scheduled' AND (NOT $1 OR c.dietitian_id = ANY($2::uuid[]))) AS appointments,
      (SELECT count(*) FROM crm.leads WHERE stage NOT IN ('Won','Lost') AND follow_up_on <= current_date) AS leads`, [scoped, user.dietitianIds])).rows[0];
  Object.assign(counts, c);
  return {
    user: { name: user.name, email: user.email, role: user.role },
    nav: NAV.filter(([k]) => can(user, k === 'audit' ? 'audit' : k, 'r')).map(([k, l]) => ({ k, l, count: counts[k] || null }))
  };
}

async function dashboard(user) {
  const day = await today();
  const scoped = ownOnly(user), ids = user.dietitianIds, money = can(user, 'money', 'r');
  const k = (await q(`SELECT
      (SELECT count(*) FROM crm.customers WHERE status = 'Active' AND (NOT $1 OR dietitian_id = ANY($2::uuid[]))) AS active,
      (SELECT coalesce(sum(amount_qar),0) FROM billing.payments WHERE date_trunc('month', paid_on) = date_trunc('month', current_date)) AS month_rev,
      (SELECT coalesce(sum(due_qar),0) FROM report.subscription_balance) AS dues,
      (SELECT count(*) FROM crm.leads WHERE stage NOT IN ('Won','Lost')) AS open_leads,
      (SELECT count(*) FROM report.subscription_balance WHERE state = 'Active' AND ends_on <= current_date + 14) AS renewals`, [scoped, ids])).rows[0];

  const sched = (await q(`SELECT a.id, to_char(a.starts_at,'HH24:MI') AS t, a.status, a.type, a.mode, c.id AS cid, c.name, c.phone, d.name AS dname
      FROM crm.appointments a JOIN crm.customers c ON c.id = a.customer_id LEFT JOIN crm.dietitians d ON d.id = a.dietitian_id
      WHERE a.starts_on = current_date AND a.status <> 'Cancelled' AND (NOT $1 OR c.dietitian_id = ANY($2::uuid[]))
      ORDER BY a.starts_at`, [scoped, ids])).rows;

  const out = {
    title: 'Dashboard', date: day.label,
    kpis: [{ l: 'Active clients', v: String(k.active), hl: true }, { l: 'Appointments today', v: String(sched.length) }],
    schedule: sched.map(a => ({
      id: a.id, time: a.t, name: a.name, customerId: a.cid, status: a.status,
      sub: [a.type, a.dname, a.mode].filter(Boolean).join(' · '),
      wa: a.status === 'Scheduled' ? wa(a.phone, `Hello ${a.name}, a reminder of your appointment today at ${a.t}. See you soon!`) : null
    })),
    actions: [can(user, 'leads', 'c') && { entity: 'leads', l: 'Lead' }, can(user, 'appointments', 'c') && { entity: 'appointments', l: 'New appointment', primary: true }].filter(Boolean)
  };
  if (money) out.kpis.push({ l: 'Revenue this month', v: qar(k.month_rev) }, { l: 'Outstanding dues', v: qar(k.dues) });
  if (can(user, 'leads', 'r')) {
    out.kpis.push({ l: 'Open leads', v: String(k.open_leads) });
    out.followups = (await q(`SELECT id, name, source, stage, follow_up_on FROM crm.leads
        WHERE stage NOT IN ('Won','Lost') AND follow_up_on <= current_date ORDER BY follow_up_on LIMIT 8`)).rows
      .map(l => ({ id: l.id, name: l.name, sub: [l.source, l.stage].filter(Boolean).join(' · '), date: fmtDate(l.follow_up_on) }));
  }
  if (can(user, 'subscriptions', 'r')) {
    out.kpis.push({ l: 'Renewals in 14 days', v: String(k.renewals) });
    out.renewals = (await q(`SELECT b.customer_id, c.name, c.phone, p.name AS pkg, b.ends_on FROM report.subscription_balance b
        JOIN crm.customers c ON c.id = b.customer_id JOIN billing.packages p ON p.id = b.package_id
        WHERE b.state = 'Active' AND b.ends_on <= current_date + 14 ORDER BY b.ends_on LIMIT 10`)).rows
      .map(r => ({ customerId: r.customer_id, name: r.name, sub: `${r.pkg} ends ${fmtDate(r.ends_on)}`,
        wa: wa(r.phone, `Hello ${r.name}, your ${r.pkg} package ends on ${fmtDate(r.ends_on)}. Would you like to renew?`) }));
  }
  if (money) out.revenue = await monthly(6);
  return out;
}

async function monthly(n, year) {
  const rows = (await q(year
    ? `SELECT m::date AS m, coalesce(sum(p.amount_qar),0) AS v FROM generate_series(make_date($1,1,1), make_date($1,12,1), '1 month') m
       LEFT JOIN billing.payments p ON date_trunc('month', p.paid_on) = m GROUP BY m ORDER BY m`
    : `SELECT m::date AS m, coalesce(sum(p.amount_qar),0) AS v FROM generate_series(date_trunc('month', current_date) - ($1 - 1) * interval '1 month', date_trunc('month', current_date), '1 month') m
       LEFT JOIN billing.payments p ON date_trunc('month', p.paid_on) = m GROUP BY m ORDER BY m`, [year || n])).rows;
  const max = Math.max(0, ...rows.map(r => r.v));
  return rows.map((r, i) => ({ l: MON[Number(r.m.slice(5, 7)) - 1], v: short(r.v), pct: pct(r.v, max), last: i === rows.length - 1 }));
}

function bars(rows, fmt = String) {
  const max = Math.max(0, ...rows.map(r => Number(r.v)));
  return rows.filter(r => Number(r.v) > 0).map(r => ({ l: r.l || 'Not set', v: fmt(r.v), pct: pct(Number(r.v), max) }));
}

async function reports(user) {
  if (!can(user, 'reports', 'r')) throw new HttpError(403, 'You do not have access to this.');
  const year = Number((await q("SELECT extract(year FROM current_date)::int AS y")).rows[0].y);
  const k = (await q(`SELECT
      (SELECT coalesce(sum(amount_qar),0) FROM billing.payments WHERE extract(year FROM paid_on) = $1) AS rev,
      (SELECT count(*) FROM crm.customers) AS customers,
      (SELECT count(*) FROM crm.leads) AS leads, (SELECT count(*) FROM crm.leads WHERE stage = 'Won') AS won,
      (SELECT count(*) FROM crm.appointments WHERE starts_on <= current_date AND status <> 'Scheduled') AS past,
      (SELECT count(*) FROM crm.appointments WHERE starts_on <= current_date AND status = 'Completed') AS done,
      (SELECT count(*) FROM crm.appointments WHERE starts_on <= current_date AND status = 'No-show') AS noshow`, [year])).rows[0];
  const rate = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '–');
  const g = async sql => (await q(sql, [year])).rows;
  return {
    title: 'Reports', date: `${year} so far`,
    kpis: [{ l: `Revenue ${year}`, v: qar(k.rev), hl: true }, { l: 'Customers', v: String(k.customers) }, { l: 'Lead conversion', v: rate(k.won, k.leads) },
      { l: 'Completed appointments', v: rate(k.done, k.past) }, { l: 'No-show rate', v: rate(k.noshow, k.past) }],
    charts: [
      { title: `Revenue by month, ${year}`, type: 'cols', wide: true, items: await monthly(12, year) },
      { title: 'Revenue by package', type: 'bars', items: bars(await g(`SELECT coalesce(pk.name,'Other') AS l, sum(p.amount_qar) AS v FROM billing.payments p
          LEFT JOIN billing.subscriptions s ON s.id = p.subscription_id LEFT JOIN billing.packages pk ON pk.id = s.package_id
          WHERE extract(year FROM p.paid_on) = $1 GROUP BY 1 ORDER BY 2 DESC`), qar) },
      { title: 'Revenue by dietitian', type: 'bars', items: bars(await g(`SELECT coalesce(d.name,'Unassigned') AS l, sum(p.amount_qar) AS v FROM billing.payments p
          JOIN crm.customers c ON c.id = p.customer_id LEFT JOIN crm.dietitians d ON d.id = c.dietitian_id
          WHERE extract(year FROM p.paid_on) = $1 GROUP BY 1 ORDER BY 2 DESC`), qar) },
      { title: 'Payment methods', type: 'bars', items: bars(await g(`SELECT method AS l, sum(amount_qar) AS v FROM billing.payments WHERE extract(year FROM paid_on) = $1 GROUP BY 1 ORDER BY 2 DESC`), qar) },
      { title: 'Active clients by goal', type: 'bars', items: bars(await g(`SELECT goal AS l, count(*) AS v FROM crm.customers WHERE status = 'Active' AND $1 > 0 GROUP BY 1 ORDER BY 2 DESC`)) },
      { title: 'Leads by source', type: 'bars', items: bars(await g(`SELECT source AS l, count(*) AS v FROM crm.leads WHERE $1 > 0 GROUP BY 1 ORDER BY 2 DESC`)) },
      { title: 'Lead win rate by source', type: 'bars', items: bars(await g(`SELECT source AS l, round(100.0 * count(*) FILTER (WHERE stage = 'Won') / count(*)) AS v
          FROM crm.leads WHERE $1 > 0 GROUP BY 1 ORDER BY 2 DESC`), v => `${v}%`) }
    ]
  };
}

async function customerFile(user, id) {
  if (!can(user, 'customers', 'r')) throw new HttpError(403, 'You do not have access to this.');
  const c = await getRecord(user, E.customers, id);
  const health = can(user, 'health', 'r');
  const p = (await q('SELECT * FROM report.customer_progress WHERE customer_id = $1', [id])).rows[0] || {};
  const d = c.dietitian_id ? (await q('SELECT name FROM crm.dietitians WHERE id = $1', [c.dietitian_id])).rows[0] : null;
  const out = {
    id, name: c.name, status: c.status, sub: [c.goal, d && d.name].filter(Boolean).join(' · '),
    wa: wa(c.phone, `Hello ${c.name},`), canEdit: can(user, 'customers', 'u'),
    kpis: [], profile: [], health: [], sections: []
  };
  const P = (l, v) => { if (v !== null && v !== undefined && v !== '') out.profile.push({ l, v: String(v) }); };
  P('Phone', c.phone); P('Email', c.email); P('Gender', c.gender); P('Age', p.age); P('Area', c.area); P('Nationality', c.nationality);
  P('Customer since', fmtDate(String(c.created_at.toISOString ? c.created_at.toISOString() : c.created_at).slice(0, 10)));
  if (health) {
    P('Height (cm)', c.height_cm); P('Target weight (kg)', c.target_kg);
    if (c.conditions) out.health.push({ l: 'Medical conditions', v: c.conditions });
    if (c.allergies) out.health.push({ l: 'Allergies / dislikes', v: c.allergies });
    out.kpis.push({ l: 'Weight', v: kg(p.current_kg), hl: true }, { l: 'Change', v: signedKg(p.change_kg) }, { l: 'To target', v: signedKg(p.to_target_kg) }, { l: 'BMI', v: p.bmi ? String(p.bmi) : '–' });
    const w = (await q('SELECT id, measured_on, weight_kg FROM crm.measurements WHERE customer_id = $1 ORDER BY measured_on, created_at', [id])).rows;
    const vs = w.map(x => x.weight_kg), mn = Math.min(...vs), mx = Math.max(...vs), r = mx - mn || 1;
    out.weights = {
      canLog: can(user, 'measurements', 'c'), canDelete: can(user, 'measurements', 'd'),
      line: w.length > 1 ? w.map((x, i) => `${((i / (w.length - 1)) * 300).toFixed(1)},${(8 + (1 - (x.weight_kg - mn) / r) * 64).toFixed(1)}`).join(' ') : '',
      list: w.slice(-6).reverse().map(x => ({ id: x.id, date: fmtDate(x.measured_on), v: kg(x.weight_kg) })),
      today: (await today()).iso
    };
  }
  if (c.notes) out.notes = c.notes;
  if (can(user, 'money', 'r') || can(user, 'subscriptions', 'r')) {
    const due = (await q('SELECT coalesce(sum(due_qar),0) AS d FROM report.subscription_balance WHERE customer_id = $1', [id])).rows[0].d;
    out.kpis.push({ l: 'Due', v: qar(due) });
  }
  const sec = async (key, title, add, cols) => {
    if (!can(user, E[key].area, 'r')) return;
    const data = await list(user, key, { customer: id });
    const keep = cols.map(k => data.columns.findIndex(c2 => c2.k === k));
    out.sections.push({ key, title, add: can(user, E[key].area, 'c') ? add : null, total: data.total,
      columns: keep.map(i => data.columns[i]), rows: data.rows.map(r => ({ id: r.id, cells: keep.map(i => r.cells[i]) })) });
  };
  await sec('appointments', 'Appointments', 'New appointment', ['starts_on', 'starts_at', 'dietitian', 'type', 'status']);
  await sec('plans', 'Meal plans', 'New meal plan', ['title', 'starts_on', 'ends_on', 'dietitian']);
  await sec('subscriptions', 'Subscriptions', 'New subscription', ['package', 'starts_on', 'ends_on', 'total_qar', 'paid_qar', 'due_qar', 'state']);
  await sec('payments', 'Payments', 'Record payment', ['invoice_no', 'paid_on', 'method', 'amount_qar']);
  return out;
}

async function addMeasurement(user, customerId, body, ip) {
  if (!can(user, 'measurements', 'c')) throw new HttpError(403, 'You do not have access to this.');
  uuidOr404(customerId);
  await getRecord(user, E.customers, customerId);
  const date = String(body?.date || ''), w = Number(body?.weight);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'Enter a valid date.');
  if (!Number.isFinite(w) || w < 10 || w > 400) throw new HttpError(400, 'Weight must be between 10 and 400 kg.');
  const row = (await q('INSERT INTO crm.measurements (customer_id, measured_on, weight_kg, created_by) VALUES ($1,$2,$3,$4) RETURNING *', [customerId, date, w, user.id])).rows[0];
  await audit(user.id, ip, 'create', 'measurements', row.id, null, row);
  return { message: 'Weight logged.' };
}

async function deleteMeasurement(user, id, ip) {
  if (!can(user, 'measurements', 'd')) throw new HttpError(403, 'You do not have access to this.');
  uuidOr404(id);
  const row = (await q('SELECT * FROM crm.measurements WHERE id = $1', [id])).rows[0];
  if (!row) throw new HttpError(404, 'Not found.');
  await customerInScope(user, row.customer_id);
  await q('DELETE FROM crm.measurements WHERE id = $1', [id]);
  await audit(user.id, ip, 'delete', 'measurements', id, row, null);
  return { message: 'Removed.' };
}

async function convertLead(user, id, ip) {
  if (!can(user, 'customers', 'c') || !can(user, 'leads', 'u')) throw new HttpError(403, 'You do not have access to this.');
  uuidOr404(id);
  return tx(async c => {
    const l = (await c.query('SELECT * FROM crm.leads WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!l) throw new HttpError(404, 'Not found.');
    if (l.stage === 'Won' && l.customer_id) return { customerId: l.customer_id, message: 'Already converted.' };
    if (!l.phone) throw new HttpError(400, 'Add a phone number to the lead first.');
    const cust = (await c.query(`INSERT INTO crm.customers (name, phone, status, lead_source, notes, dietitian_id)
        VALUES ($1,$2,'Active',$3,$4,$5) RETURNING *`,
      [l.name, l.phone, l.source, `From lead${l.source ? ' (' + l.source + ')' : ''}. ${l.notes || ''}`.slice(0, 2000), ownOnly(user) ? user.dietitianIds[0] || null : null])).rows[0];
    const after = (await c.query("UPDATE crm.leads SET stage = 'Won', customer_id = $2 WHERE id = $1 RETURNING *", [id, cust.id])).rows[0];
    await audit(user.id, ip, 'create', 'customers', cust.id, null, cust, c);
    await audit(user.id, ip, 'update', 'leads', id, l, after, c);
    return { customerId: cust.id, message: 'Customer created.' };
  });
}

async function auditLog(user, query) {
  if (!can(user, 'audit', 'r')) throw new HttpError(403, 'You do not have access to this.');
  const page = Math.max(1, Math.min(10000, parseInt(query.page, 10) || 1));
  const total = (await q('SELECT count(*)::int AS n FROM audit.log')).rows[0].n;
  const rows = (await q(`SELECT a.id, to_char(a.at AT TIME ZONE 'Asia/Qatar', 'YYYY-MM-DD HH24:MI') AS at, s.name, a.action, a.entity, a.record_id, host(a.ip) AS ip
      FROM audit.log a LEFT JOIN auth.staff s ON s.id = a.staff_id ORDER BY a.at DESC LIMIT 50 OFFSET $1`, [(page - 1) * 50])).rows;
  return {
    key: 'audit', title: 'Audit log', total, page, pages: Math.max(1, Math.ceil(total / 50)), canAdd: false, link: 'none', filter: null,
    columns: [{ k: 'at', l: 'When', kind: 'text' }, { k: 'name', l: 'Who', kind: 'strong' }, { k: 'action', l: 'Action', kind: 'text' }, { k: 'entity', l: 'Record type', kind: 'text' }, { k: 'ip', l: 'IP address', kind: 'text' }],
    rows: rows.map(r => ({ id: String(r.id), cells: [r.at, r.name || '—', r.action, r.entity || '', r.ip || ''] }))
  };
}

module.exports = { me, dashboard, reports, customerFile, addMeasurement, deleteMeasurement, convertLead, auditLog };
