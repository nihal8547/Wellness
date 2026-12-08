'use strict';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('./config');
const { q } = require('./db');
const { HttpError, audit } = require('./util');

const COOKIE = 'wcrm_session';
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-' + Math.random(), 12);

// ---- Permissions: checked on the server for every request ----
// r = read, c = create, u = update, d = delete
const PERMS = {
  Admin:        { dashboard: 'r', customers: 'rcud', health: 'rcud', dietitians: 'rcud', appointments: 'rcud', plans: 'rcud', measurements: 'rcud', packages: 'rcud', subscriptions: 'rcud', payments: 'rcud', leads: 'rcud', staff: 'rcud', reports: 'r', money: 'r', audit: 'r' },
  Manager:      { dashboard: 'r', customers: 'rcud', health: 'rcud', dietitians: 'rcu',  appointments: 'rcud', plans: 'rcud', measurements: 'rcud', packages: 'rcud', subscriptions: 'rcud', payments: 'rcud', leads: 'rcud', staff: 'r',    reports: 'r', money: 'r' },
  Receptionist: { dashboard: 'r', customers: 'rcu',                    dietitians: 'r',    appointments: 'rcud',                                       packages: 'r',    subscriptions: 'rcu',  payments: 'rc',   leads: 'rcud' },
  Dietitian:    { dashboard: 'r', customers: 'rcu',  health: 'rcu',  dietitians: 'r',    appointments: 'rcu',  plans: 'rcud', measurements: 'rcud', own: 'r' },
  Accountant:   { dashboard: 'r', customers: 'r',                      dietitians: 'r',                                                                packages: 'rcu',  subscriptions: 'rcud', payments: 'rcud', reports: 'r', money: 'r' }
};

const can = (user, area, op = 'r') => !!(PERMS[user.role] && (PERMS[user.role][area] || '').includes(op));
const ownOnly = user => can(user, 'own');   // dietitians see only their own clients

function require_(area, op = 'r') {
  return (req, res, next) => (can(req.user, area, op) ? next() : next(new HttpError(403, 'You do not have access to this.')));
}

function setCookie(res, token) {
  res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'strict', secure: config.cookieSecure, path: '/api',
    maxAge: config.sessionHours * 3600 * 1000
  });
}

// Every request: valid token, active account, token not revoked.
async function authenticate(req, res, next) {
  try {
    const token = req.cookies && req.cookies[COOKIE];
    if (!token) throw new HttpError(401, 'Please sign in.');
    let claims;
    try { claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }); }
    catch { throw new HttpError(401, 'Your session has ended. Please sign in again.'); }
    const { rows } = await q(
      `SELECT s.id, s.name, s.email, s.role, s.token_version,
              coalesce(array_agg(d.id) FILTER (WHERE d.id IS NOT NULL), '{}') AS dietitian_ids
       FROM auth.staff s LEFT JOIN crm.dietitians d ON d.staff_id = s.id
       WHERE s.id = $1 AND s.is_active GROUP BY s.id`, [claims.sub]);
    const u = rows[0];
    if (!u || u.token_version !== claims.tv) throw new HttpError(401, 'Your session has ended. Please sign in again.');
    req.user = { id: u.id, name: u.name, email: u.email, role: u.role, dietitianIds: u.dietitian_ids };
    next();
  } catch (e) { next(e); }
}

// Cross-site request guard for anything that changes data (on top of SameSite=strict cookies).
function csrfGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'wcrm') return next(new HttpError(403, 'Request blocked.'));
  next();
}

async function login(req, res) {
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 120);
  const password = String(req.body?.password || '').slice(0, 200);
  const { rows } = await q('SELECT * FROM auth.staff WHERE lower(email) = $1', [email]);
  const u = rows[0];
  const locked = u && u.locked_until && new Date(u.locked_until) > new Date();
  const ok = await bcrypt.compare(password, (u && u.password_hash) || DUMMY_HASH);   // same work either way
  if (!u || !u.is_active || locked || !ok) {
    if (u && !locked) {
      await q(`UPDATE auth.staff SET failed_logins = failed_logins + 1,
               locked_until = CASE WHEN failed_logins + 1 >= 5 THEN now() + interval '15 minutes' END
               WHERE id = $1`, [u.id]);
    }
    await audit(null, req.ip, 'login_failed', 'staff', u ? u.id : null, null, { email });
    throw new HttpError(401, locked ? 'Too many tries. Please wait 15 minutes.' : 'Wrong email or password.');
  }
  await q('UPDATE auth.staff SET failed_logins = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [u.id]);
  const token = jwt.sign({ sub: u.id, tv: u.token_version }, config.jwtSecret, { algorithm: 'HS256', expiresIn: `${config.sessionHours}h` });
  setCookie(res, token);
  await audit(u.id, req.ip, 'login', 'staff', u.id);
  res.json({ ok: true });
}

function logout(req, res) {
  res.clearCookie(COOKIE, { path: '/api', sameSite: 'strict', secure: config.cookieSecure, httpOnly: true });
  res.json({ ok: true });
}

async function changePassword(req, res) {
  const cur = String(req.body?.current || ''), next = String(req.body?.next || '');
  checkPassword(next);
  const { rows } = await q('SELECT password_hash FROM auth.staff WHERE id = $1', [req.user.id]);
  if (!(await bcrypt.compare(cur, rows[0].password_hash || DUMMY_HASH))) throw new HttpError(400, 'Current password is wrong.');
  const r = await q('UPDATE auth.staff SET password_hash = $2, token_version = token_version + 1 WHERE id = $1 RETURNING token_version',
    [req.user.id, await bcrypt.hash(next, 12)]);
  setCookie(res, jwt.sign({ sub: req.user.id, tv: r.rows[0].token_version }, config.jwtSecret, { algorithm: 'HS256', expiresIn: `${config.sessionHours}h` }));
  await audit(req.user.id, req.ip, 'password_change', 'staff', req.user.id);
  res.json({ ok: true });
}

function checkPassword(p) {
  if (typeof p !== 'string' || p.length < 10 || p.length > 200) throw new HttpError(400, 'Password must be 10 to 200 characters.');
}

// First start: create the owner account from ADMIN_EMAIL / ADMIN_PASSWORD.
async function bootstrapAdmin() {
  const { rows } = await q('SELECT count(*)::int AS n FROM auth.staff');
  if (rows[0].n > 0) return;
  if (!config.adminEmail || config.adminPassword.length < 10) {
    console.error('No staff accounts yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters) to create the owner account.');
    process.exit(1);
  }
  await q('INSERT INTO auth.staff (name, email, role, password_hash) VALUES ($1, $2, $3, $4)',
    [config.adminName, config.adminEmail.toLowerCase(), 'Admin', await bcrypt.hash(config.adminPassword, 12)]);
  console.log(`owner account created for ${config.adminEmail}`);
}

module.exports = { PERMS, can, ownOnly, require_, authenticate, csrfGuard, login, logout, changePassword, checkPassword, bootstrapAdmin, bcrypt };
