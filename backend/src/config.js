'use strict';
// All settings come from environment variables (see .env.example at the repo root).

function need(name, check, hint) {
  const v = process.env[name];
  if (!v || (check && !check(v))) {
    console.error(`Missing or invalid ${name}. ${hint}`);
    process.exit(1);
  }
  return v;
}

const config = {
  port: Number(process.env.PORT || 3000),
  databaseUrl: need('DATABASE_URL', null, 'Example: postgres://wellness:secret@db:5432/wellness'),
  jwtSecret: need('JWT_SECRET', v => v.length >= 32, 'Use at least 32 random characters: openssl rand -hex 32'),
  sessionHours: Number(process.env.SESSION_HOURS || 12),
  cookieSecure: process.env.COOKIE_SECURE !== 'false',      // keep true behind HTTPS
  timezone: process.env.APP_TIMEZONE || 'Asia/Qatar',
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminName: process.env.ADMIN_NAME || 'Owner',
  seedSample: process.env.SEED_SAMPLE === 'true',
  staticDir: process.env.STATIC_DIR || '',                   // only for running without nginx
  trustProxy: process.env.TRUST_PROXY || 'loopback, uniquelocal'
};

module.exports = config;
