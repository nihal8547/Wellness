'use strict';
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const db = require('./db');
const auth = require('./auth');
const crud = require('./crud');
const views = require('./views');
const { HttpError } = require('./util');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.trustProxy);
app.use(helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], styleSrcAttr: ["'unsafe-inline'"], imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"], frameAncestors: ["'none'"], formAction: ["'self'"], baseUri: ["'none'"], objectSrc: ["'none'"] } },
  referrerPolicy: { policy: 'no-referrer' }
}));
app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());

const api = express.Router();
api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

api.get('/health', wrap(async (req, res) => { await db.q('SELECT 1'); res.json({ ok: true }); }));

const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' } });
api.post('/auth/login', loginLimit, auth.csrfGuard, wrap(auth.login));
api.post('/auth/logout', auth.csrfGuard, auth.logout);

// Everything below needs a signed-in staff member.
api.use(rateLimit({ windowMs: 60 * 1000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false }));
api.use(auth.authenticate, auth.csrfGuard);

api.get('/me', wrap(async (req, res) => res.json(await views.me(req.user))));
api.post('/auth/password', wrap(auth.changePassword));
api.get('/dashboard', wrap(async (req, res) => res.json(await views.dashboard(req.user))));
api.get('/reports', wrap(async (req, res) => res.json(await views.reports(req.user))));
api.get('/audit', wrap(async (req, res) => res.json(await views.auditLog(req.user, req.query))));
api.get('/customers/:id/file', wrap(async (req, res) => res.json(await views.customerFile(req.user, crud.uuidOr404(req.params.id)))));
api.post('/customers/:id/measurements', wrap(async (req, res) => res.status(201).json(await views.addMeasurement(req.user, req.params.id, req.body, req.ip))));
api.delete('/measurements/:id', wrap(async (req, res) => res.json(await views.deleteMeasurement(req.user, req.params.id, req.ip))));
api.post('/leads/:id/convert', wrap(async (req, res) => res.json(await views.convertLead(req.user, req.params.id, req.ip))));

api.get('/forms/:entity', wrap(async (req, res) => {
  if (req.query.id) crud.uuidOr404(req.query.id);
  res.json(await crud.form(req.user, req.params.entity, req.query));
}));
api.get('/export/:entity', wrap(async (req, res) => {
  const body = await crud.csv(req.user, req.params.entity, req.query);
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${req.params.entity.replace(/[^a-z]/g, '')}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(body);
}));
api.get('/list/:entity', wrap(async (req, res) => res.json(await crud.list(req.user, req.params.entity, req.query))));
api.post('/records/:entity', wrap(async (req, res) => res.status(201).json(await crud.save(req.user, req.params.entity, null, req.body, req.ip))));
api.put('/records/:entity/:id', wrap(async (req, res) => res.json(await crud.save(req.user, req.params.entity, crud.uuidOr404(req.params.id), req.body, req.ip))));
api.delete('/records/:entity/:id', wrap(async (req, res) => res.json(await crud.remove(req.user, req.params.entity, crud.uuidOr404(req.params.id), req.ip))));

api.use((req, res, next) => next(new HttpError(404, 'Not found.')));

// Errors: friendly message for known problems, nothing internal leaks out.
api.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, fields: err.fields });
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Bad request.' });
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Too much data in one request.' });
  if (err && err.code === '23505') return res.status(409).json({ error: 'That already exists (for example, the email is already used).' });
  if (err && err.code === '23503') return res.status(400).json({ error: 'A linked record was not found.' });
  if (err && (err.code === '23514' || err.code === '22P02' || err.code === '22007' || err.code === '22008')) return res.status(400).json({ error: 'Please check the values you entered.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.use('/api', api);

// Optional: serve the frontend from here when running without nginx (local development).
if (config.staticDir) {
  const dir = path.resolve(config.staticDir);
  app.use(express.static(dir, { index: 'index.html', maxAge: '1h' }));
}

async function start() {
  await db.migrate();
  await auth.bootstrapAdmin();
  if (config.seedSample) await db.seedSample();
  app.listen(config.port, () => console.log(`Wellness CRM API listening on ${config.port}`));
}

if (require.main === module) {
  start().catch(e => { console.error('Startup failed:', e.message); process.exit(1); });
}

module.exports = { app, start };
