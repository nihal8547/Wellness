# Wellness

A management system for a wellness and nutrition business in Qatar. It covers customers, dietitians, consultations, diet and meal plans, packages, payments in QAR, and later a customer mobile app.

## What's in this repo

| Path | What it is |
| --- | --- |
| `crm/index.html` | **Phase 1: admin CRM / ERP web app** (a single HTML file, no build step) |
| `docs/PLAN.md` | Full business app plan: roles, modules, admin pages, mobile app screens, user flows, data model, tech stack, Qatar specifics and roadmap |

## Phase 1 CRM: features

- **Dashboard:** active clients, today's appointments, revenue this month, outstanding dues, open leads, renewals due in 14 days, a 6-month revenue chart, and WhatsApp reminder links
- **Customers:** profile, health info (height, weight, goal, medical conditions, allergies), assigned dietitian, weight log with chart, BMI, and a full customer file showing appointments, meal plans, subscriptions and payments
- **Dietitians:** specialty, languages, working days, fee, active client count
- **Appointments:** consultation, follow-up, InBody or online; clinic, online or home visit; scheduled, completed, no-show or cancelled
- **Meal plans:** calories, macros, water, and breakfast, lunch, dinner and snacks
- **Packages, subscriptions, payments:** prices in QAR, automatic end dates, paid and due amounts, invoice numbers, and Cash, Card, Bank transfer, Fawran or payment link
- **Leads:** source, stage, follow-up date, assigned staff member, and a one-click convert to customer
- **Reports:** revenue by month, package, dietitian and payment method; leads by source and win rate; no-show rate
- **Staff and roles:** Admin, Manager, Receptionist, Dietitian and Accountant (a role preview menu)
- **English and Arabic** (RTL) switch, and CSV copy for Excel or Sheets

## Running it

- **Live version (data saved):** the hosted copy on claude.ai stores data in the cloud.
- **Locally:** open `crm/index.html` in a browser. Outside claude.ai there is no database, so the app runs in offline mode and anything you add is lost when you close the page.

## Next steps (see `docs/PLAN.md`)

1. Move the CRM to the production stack: Next.js admin, NestJS API and PostgreSQL, hosted in a Qatar cloud region.
2. Add real staff logins with role permissions, an audit log, and phone OTP.
3. Build the customer and dietitian mobile app in Flutter.
4. Phase 2: meal subscriptions, the kitchen and delivery.
