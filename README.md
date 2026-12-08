# Wellness

A management system (CRM / ERP) for a wellness and nutrition business in Qatar. It handles customers and their health files, dietitians, appointments, meal plans, packages, subscriptions, payments in QAR, leads, reports and staff logins.

## How it is built

```
 Browser ──► web (nginx)  ──/api──►  api (Node.js)  ──►  db (PostgreSQL 16)
             static files            all logic,           schemas: auth, crm,
             display only            permissions,         billing, audit, report
                                     totals, reports
```

- **The frontend only displays.** Every total, filter, search, default value, permission and report is worked out on the server or in the database. The browser gets finished tables, forms and numbers.
- **PostgreSQL schemas** keep each area separate:

| Schema | Tables |
| --- | --- |
| `auth` | `staff` (logins and roles) |
| `crm` | `customers`, `dietitians`, `measurements`, `appointments`, `meal_plans`, `leads` |
| `billing` | `packages`, `subscriptions`, `payments`, `invoice_seq` |
| `audit` | `log`: who changed what, and when |
| `report` | `subscription_balance` (total, paid, due and status) and `customer_progress` (BMI, weight change) views |

## Repo layout

| Path | What it is |
| --- | --- |
| `docker-compose.yml` | Runs everything: `db`, `api` and `web` |
| `.env.example` | Settings to copy into `.env` |
| `db/migrations/` | SQL for the schemas, tables and views. These run automatically when the API starts |
| `db/seed/sample.sql` | Optional sample data, loaded when `SEED_SAMPLE=true` |
| `backend/` | API: Express 5, `pg`, bcrypt and JWT cookie sessions |
| `frontend/` | Display-only web app (HTML, CSS and JS, no build step) plus the nginx config |
| `crm/index.html` | Original single-file prototype (the claude.ai version) |
| `docs/PLAN.md` | Full business app plan |
| `SECURITY.md` | Security review and protections |

## Run it with Docker

```bash
cp .env.example .env
# edit .env: set POSTGRES_PASSWORD, JWT_SECRET (openssl rand -hex 32), ADMIN_EMAIL, ADMIN_PASSWORD
# for a first try on your own computer also set SEED_SAMPLE=true and COOKIE_SECURE=false
docker compose up -d --build
```

Open http://localhost:8080 and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Then add your staff under **Staff**. To give a dietitian their own login, create a staff account with the Dietitian role, and then pick that account under **Dietitians → Login account**.

Useful commands:

```bash
docker compose logs -f api                                   # API logs
docker compose exec db psql -U wellness -d wellness          # database shell
docker compose exec db pg_dump -U wellness wellness > backup.sql   # backup
docker compose down                                          # stop (data stays in the pgdata volume)
```

For production, put it behind HTTPS (for example Caddy, Traefik, or a cloud load balancer in a Qatar region), keep `COOKIE_SECURE=true`, and schedule daily `pg_dump` backups.

## Roles

| Role | Can use |
| --- | --- |
| Admin | Everything, including staff accounts and the audit log |
| Manager | Everything except creating staff accounts and the audit log |
| Receptionist | Customers (without medical details), appointments, leads, subscriptions, recording payments |
| Dietitian | **Only their own clients**: health details, weights, appointments and meal plans |
| Accountant | Packages, subscriptions, payments and reports. Customer names only |

These rules are checked by the API on every request, not just hidden in the menu.

## Features

- **Dashboard:** active clients, today's schedule, revenue this month, outstanding dues, open leads, renewals due in 14 days, a 6-month revenue chart and WhatsApp reminder links
- **Customer file:** profile, medical conditions and allergies, a weight log with chart, BMI, change and distance to target, plus their appointments, meal plans, subscriptions and payments
- **Subscriptions:** the end date comes from the package automatically, and total, paid, due and status are calculated in the database
- **Payments:** automatic invoice numbers (INV-00001), the amount due is filled in for you, and a payment can't be linked to another customer's subscription
- **Leads:** follow-up dates, overdue flags, and convert to customer in one click
- **Reports:** revenue by month, package, dietitian and payment method; leads by source and win rate; completed and no-show rates
- CSV download made on the server, safe to open in Excel
- English and Arabic (right-to-left) switch

## Next steps (see `docs/PLAN.md`)

1. Phone OTP login and the customer mobile app (Flutter), using this same API
2. Payment gateway (online payment links) and the WhatsApp Business API for automatic reminders
3. Phase 2: meal subscriptions, the kitchen and delivery
