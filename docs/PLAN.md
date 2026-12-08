# Qatar Wellness Business App: Full Plan

Last updated: 2026-12-08

## Overview

One platform runs the whole wellness business: a web admin panel for the owner, staff and dietitians, plus a mobile app for customers (and a lighter dietitian view). Customers book consultations, get diet plans, subscribe to meal plans, track progress and pay in QAR. The business sees every customer, dietitian, booking, subscription and payment in one place.

**Goals**

- Replace WhatsApp groups, Excel sheets and paper diet charts with one system.
- Let dietitians manage more clients with templates, check-ins and messaging.
- Grow recurring revenue through meal plan subscriptions and packages.
- Work fully in Arabic and English, with Qatar payment methods.

**Three apps, one backend**

| App | Who uses it | Platform |
| --- | --- | --- |
| Admin web panel | Owner, managers, staff, dietitians | Web (desktop/tablet) |
| Customer mobile app | Customers | iOS + Android |
| Dietitian app (mode inside the same mobile app, or web) | Dietitians | Mobile + web |
| Public website + booking page | New visitors | Web |

## User roles and permissions

Five roles cover the business; permissions are set per role and can be fine-tuned per user.

| Role | What they do | Key permissions |
| --- | --- | --- |
| Super admin (owner) | Runs the business, sees everything | All modules, settings, finance, roles, branches |
| Manager / branch admin | Day-to-day operations of a branch | Customers, bookings, staff schedule, reports for own branch |
| Dietitian / nutritionist | Consults and follows up clients | Own clients only: assessments, diet plans, notes, chat, own calendar |
| Staff (reception, sales, kitchen, delivery, accounts) | Front desk, sales, meal production, delivery, billing | Limited by sub-role: e.g. kitchen sees daily meal counts, delivery sees routes, accounts sees invoices |
| Customer | Books, follows the plan, pays | Own profile, plans, bookings, progress, payments, chat with assigned dietitian |

Rules that matter:

- A dietitian sees only assigned clients; medical data is hidden from sales and delivery staff.
- Every change to health data and payments is logged (who, what, when).
- Optional extra roles later: fitness trainer, corporate client admin, franchise owner.

## Modules

Fifteen modules make up the full system; the MVP column marks what ships first (see Roadmap).

| # | Module | Main features | MVP |
| --- | --- | --- | --- |
| 1 | Auth and user management | Phone OTP login (Qatar +974), email login, roles and permissions, staff accounts, audit log | Yes |
| 2 | Customer (CRM) | Profile, QID optional, family members, tags, lead source, assigned dietitian, notes, documents, lifetime value | Yes |
| 3 | Health assessment | Intake form: height, weight, BMI, goals, medical conditions, allergies, medications, lifestyle, lab reports upload, consent | Yes |
| 4 | Dietitian management | Profiles, specialties, languages, MOPH licence number and expiry, working hours, leave, commission, client load | Yes |
| 5 | Appointments and consultations | Clinic or online (video) booking, calendar per dietitian, slots, reschedule/cancel rules, reminders, no-show tracking, follow-up scheduling | Yes |
| 6 | Diet plans | Plan builder with food database (Arabic and Indian/Asian/Western foods), macros and calories, templates, PDF export, versioning | Yes |
| 7 | Meal plans and subscriptions | Packages (e.g. weight loss 20/26 days), meal choices per day, pause/freeze, delivery days, auto-renew, menu rotation | Phase 2 |
| 8 | Kitchen and delivery | Daily production sheet, labels, packing list, delivery zones (Doha, Al Wakrah, Lusail, Al Rayyan...), driver app/routes, delivery status | Phase 2 |
| 9 | Progress tracking | Weight, body measurements, body-fat/InBody results, photos, water, steps, food log, charts, wearable sync (Apple Health/Google Health Connect) | Yes (basic) |
| 10 | Payments and billing | QAR pricing, online pay links, card/Apple Pay/Google Pay, cash/POS entry, invoices, refunds, packages and wallet credit, promo codes | Yes |
| 11 | Messaging | In-app chat customer ↔ dietitian, file/photo sharing, WhatsApp Business notifications, canned replies | Yes (basic) |
| 12 | Notifications | Push, SMS, WhatsApp, email: reminders, plan updates, payment due, renewal, birthday | Yes |
| 13 | Marketing and loyalty | Promo codes, referral rewards, loyalty points, campaigns, feedback and ratings | Phase 3 |
| 14 | Content and programs | Recipes, articles, videos, challenges, group programs (e.g. Ramadan program) | Phase 3 |
| 15 | Reports and analytics | Revenue, active clients, renewals and churn, dietitian performance, bookings, meals produced, outstanding payments | Yes (basic) |

Settings sit across all modules: branches, services and prices, tax/VAT toggle (Qatar has no VAT today), languages, templates, working hours, holidays, integrations.

## Web admin panel pages

The admin panel has about 45 pages; each role sees only its own menu.

**Super admin and manager**

1. Login, forgot password, 2-step verification
2. Dashboard: today's bookings, new customers, revenue, active subscriptions, renewals due, alerts
3. Customers
   1. Customer list (search, filters: dietitian, status, plan, branch)
   2. Add/edit customer
   3. Customer 360 profile with tabs: overview, assessment, diet plans, meal subscription, progress, appointments, payments, chat, notes, documents
4. Leads: enquiries from website, WhatsApp, Instagram; follow-up status; convert to customer
5. Dietitians: list, add/edit, profile, schedule and leave, assigned clients, performance, commission
6. Staff: list, roles and permissions, sub-role (reception, kitchen, delivery, accounts)
7. Appointments: calendar (day/week, per dietitian), list view, new booking, check-in, no-shows
8. Services and packages: consultation types, prices in QAR, durations, bundles
9. Diet plan templates and food database (add foods, Arabic/English names, macros)
10. Meal plans: menu builder, weekly rotation, meal library with nutrition and allergens
11. Subscriptions: active, paused, expiring, cancelled; pause/extend; renewal
12. Kitchen: daily production sheet, labels print, packing list
13. Delivery: zones and fees, drivers, daily routes, delivery status board
14. Payments: transactions, invoices, refunds, pending dues, payment links
15. Promo codes, referrals, loyalty
16. Notifications and campaigns: templates (push/SMS/WhatsApp/email), send to segment
17. Content: recipes, articles, videos, banners for the app
18. Reviews and feedback
19. Reports: revenue, customers, dietitians, subscriptions, meals, collections; export Excel/PDF
20. Settings: business profile, branches, working hours, holidays, languages, payment gateway, WhatsApp, SMS, policies (cancellation, refund), terms and privacy
21. Audit log

**Dietitian (web)**

1. My dashboard: today's appointments, clients needing follow-up, unread messages
2. My calendar and availability
3. My clients list and client profile
4. Consultation screen: assessment, notes (SOAP style), measurements, create/edit diet plan, next follow-up
5. Diet plan builder and my templates
6. Messages
7. My reports: clients, sessions, results, commission

**Staff (by sub-role)**

- Reception/sales: bookings, check-in, new customer, leads, collect payment
- Kitchen: production sheet, labels, menu of the day
- Delivery: route list, mark delivered (best as a simple driver mobile page)
- Accounts: payments, invoices, refunds, dues report

**Public website**

Home, services, dietitians, meal plans and prices, book consultation, blog/recipes, about, contact, app download, privacy policy, terms (all in Arabic and English).

## Mobile app screens

One mobile app with two modes (customer and dietitian) keeps build and store costs down; the dietitian mode shows after a dietitian logs in.

**Customer app (bottom tabs: Home, Plan, Track, Chat, Profile)**

| Area | Screens |
| --- | --- |
| Start | Splash, language select (Arabic/English), onboarding slides, login with phone OTP, sign up |
| Onboarding | Health questionnaire, goals, allergies and preferences, consent, choose dietitian or auto-assign |
| Home | Today's meals and diet plan, next appointment, water and steps, tips, offers banner |
| Consultations | Services list, dietitian list and profile, pick date/slot, clinic or video, confirm and pay, my appointments, video call screen |
| Diet plan | Current plan by day and meal, swap options, PDF download, plan history |
| Meal subscription | Packages, choose start date and delivery days, pick meals per day, address (Qatar address: zone, street, building number), pay, pause/resume, delivery tracking |
| Track | Log weight and measurements, food diary, water, photos (before/after), progress charts, InBody results |
| Chat | Chat with dietitian, send photos of meals, voice notes |
| Payments | Payment methods, invoices, wallet/credits, promo code |
| Profile | Personal info, addresses, family members, notifications, language, privacy (download/delete my data), help and WhatsApp support, logout |
| Extra | Notifications inbox, recipes and articles, challenges, refer a friend, rate session |

**Dietitian mode**

| Area | Screens |
| --- | --- |
| Today | Appointments, check-ins due, alerts (client missed logs) |
| Clients | Client list, client profile, progress charts, food diary review |
| Consult | Start video call, quick notes, update measurements, edit plan |
| Chat | All client chats, canned replies |
| Me | Availability, leave request, my stats |

**Driver (Phase 2, simple app or web page)**: today's route, customer location map, call customer, mark delivered with photo.

## Key user flows

Four flows carry most of the business; each one should take a customer under 3 minutes in the app.

**1. New customer to first consultation**

1. Customer finds the business (Instagram, Google, referral) and downloads the app or opens the booking page.
2. Signs up with phone OTP, picks Arabic or English.
3. Fills the health questionnaire and gives consent for health data.
4. Picks a service, dietitian and slot (clinic or video).
5. Pays online (or chooses pay at clinic, if allowed).
6. Gets confirmation on WhatsApp and push; reminder 24 hours and 2 hours before.

**2. Consultation to diet plan**

1. Reception checks the customer in (or the video call starts).
2. Dietitian reviews the assessment, records measurements and notes.
3. Dietitian builds the plan from a template, adjusts calories and foods, publishes it.
4. Customer sees the plan in the app instantly; next follow-up is booked.

**3. Meal plan subscription**

1. Customer picks a package (for example 4 weeks, 3 meals + 1 snack) and start date.
2. Chooses meals per day or accepts the dietitian's selection; adds delivery address and time slot.
3. Pays; the subscription appears in the kitchen sheet from the start date.
4. Kitchen prepares by the daily production sheet; drivers deliver by route.
5. Customer can pause (for travel) before the cut-off time, e.g. 48 hours ahead.
6. Renewal reminder goes out 5 days before the end; one tap to renew.

**4. Daily follow-up**

1. Customer logs weight, water, meals and photos.
2. Dietitian sees a list of clients who missed logs or are off-track.
3. Dietitian replies in chat or adjusts the plan; weekly check-in is recorded.
4. Progress charts update for both sides.

## Data model

About 25 tables cover the full system; the core is User → Customer / Dietitian, with bookings, plans, subscriptions and payments hanging off the customer.

| Entity | Key fields | Links to |
| --- | --- | --- |
| users | id, name, phone, email, password/OTP, role, language, status, branch_id | One customer or dietitian or staff profile |
| roles, permissions | role name, permission keys | users |
| branches | name, address, zone, phone, hours | staff, dietitians, appointments |
| customers | user_id, gender, date of birth, QID (optional), height, goal, assigned_dietitian_id, lead_source, tags | users, dietitians |
| health_assessments | customer_id, conditions, allergies, medications, lifestyle, lab files, consent_at, version | customers |
| dietitians | user_id, specialties, languages, MOPH licence no., licence expiry, bio, fee, commission % | users, branches |
| availability, leaves | dietitian_id, weekday, start, end, date range | dietitians |
| services | name (ar/en), type (clinic/video), duration, price_qar | appointments |
| appointments | customer_id, dietitian_id, service_id, start, end, mode, status, notes, video_link | customers, dietitians, payments |
| consultation_notes | appointment_id, subjective, objective, assessment, plan | appointments |
| measurements | customer_id, date, weight, body fat %, waist, hip, InBody file | customers |
| foods | name (ar/en), category, serving, calories, protein, carbs, fat, allergens | diet plan items, meals |
| diet_plans | customer_id, dietitian_id, start, end, target calories, status, version | customers |
| diet_plan_items | plan_id, day, meal slot, food_id or text, quantity | diet_plans, foods |
| meals | name (ar/en), photo, recipe, calories, macros, allergens, category | menus, subscription_meals |
| packages | name, days, meals per day, price_qar, delivery included | subscriptions |
| subscriptions | customer_id, package_id, start, end, status, paused days, address_id, delivery slot | customers, packages |
| subscription_meals | subscription_id, date, meal slot, meal_id, status | subscriptions, meals |
| addresses | customer_id, zone, street, building, unit, map pin | customers, deliveries |
| deliveries | subscription_id, date, driver_id, status, proof photo | subscriptions |
| progress_logs | customer_id, date, type (weight/water/food/photo/steps), value, file | customers |
| invoices, payments | customer_id, amount_qar, method, gateway ref, status, refund | appointments, subscriptions |
| promo_codes, referrals, loyalty_points | code, discount, usage, points | customers, payments |
| conversations, messages | participants, text, file, read_at | customers, dietitians |
| notifications | user_id, channel, template, status, sent_at | users |
| content | type (recipe/article/video), title (ar/en), body, media | app |
| audit_logs | user_id, action, table, record_id, before/after, time | all |

Every text that customers see is stored in two languages (ar/en). Health tables are encrypted at rest and access-logged.

## Tech stack and architecture

One backend API serves all four apps, so a booking made on the phone shows in the admin panel at once.

```
 Admin web panel   Customer app        Dietitian mode     Public website
 (Next.js+React)   (Flutter iOS+And.)  (same Flutter app) (Next.js, booking)
        \               |                  |                 /
         +---------------------------------------------------+
         |  Backend API (NestJS / Node.js, REST)              |
         |  auth & roles, bookings, plans, subscriptions,     |
         |  payments, chat, notifications, reports            |
         +---------------------------------------------------+
           |                    |                       |
   PostgreSQL + Redis      File storage            Integrations
   (data, cache, jobs)  (lab reports, photos)  (payments, WhatsApp, SMS, push, video)

   Hosted in a Qatar cloud region (Google Cloud Doha or Azure Qatar Central)
```

| Layer | Recommended | Why |
| --- | --- | --- |
| Mobile app | Flutter (one code base for iOS and Android) | Good RTL/Arabic support, fast to build, one team. React Native is a fine alternative if the team knows React |
| Admin panel and website | Next.js (React) + Tailwind + a UI kit (shadcn/ui or Ant Design) | Fast admin screens, SEO for the website, RTL support |
| Backend | Node.js with NestJS (TypeScript), REST API | Structured modules, large hiring pool. Laravel (PHP) is a good cheaper option if your team prefers it |
| Database | PostgreSQL | Reliable relational data for bookings, plans, payments |
| Cache and jobs | Redis + BullMQ | Reminders, renewals, scheduled notifications |
| Files | S3-compatible storage in the same region | Photos, lab reports, PDFs |
| Push | Firebase Cloud Messaging | iOS + Android push |
| Video consults | Agora, Twilio Video or Zoom Video SDK | In-app calls; or simple Google Meet links for MVP |
| Chat | Built on WebSockets (Socket.IO) or a service like Stream | Real-time messaging |
| Hosting | Google Cloud Doha or Azure Qatar Central, Docker containers | Data stays in Qatar |
| Monitoring | Sentry, uptime checks, daily backups | Catch errors, recover data |

Low-budget option: start the admin panel and backend on Supabase (Postgres + auth + storage) with Flutter, then move to a custom API as you grow. Check its region options against the data hosting rule first.

## Qatar specifics

Arabic support, local payments and health-data privacy are the three things that make this a Qatar product rather than a generic one.

| Area | What to build or do |
| --- | --- |
| Language | Full Arabic and English, right-to-left layout for Arabic, Arabic food and meal names, Arabic PDFs for diet plans; Malayalam/Hindi optional later for staff |
| Currency and numbers | All prices in QAR; show Western and Arabic numerals correctly; Qatar has no VAT today, but keep a tax field ready |
| Payments | Cards (Visa/Mastercard), local debit cards through NAPS, Apple Pay, Google Pay; payment links for WhatsApp; cash and POS entries for the clinic. Local gateways to compare: SADAD, SkipCash, Dibsy, QNB/CBQ bank gateways, plus regional ones like Tap or MyFatoorah |
| Phone and login | +974 phone OTP as the main login; SMS through a provider that delivers in Qatar |
| WhatsApp | Official WhatsApp Business API (through Meta or a provider like 360dialog/Twilio) for booking confirmations, reminders, renewal and payment links, using approved templates |
| Addresses | Qatar address system: zone, street, building number (blue plate), plus map pin for drivers |
| Calendar | Weekend Friday–Saturday; Ramadan timings (shifted clinic hours, suhoor/iftar meal slots); public holidays (National Day 18 Dec, Eid) |
| Privacy law | Qatar's Personal Data Privacy Protection Law (Law No. 13 of 2016) treats health data as special-nature data: processing needs authorisation from the regulator (NCGAA), a data protection impact assessment, consent, and breach notice within 72 hours. Fines go up to QAR 5 million. [DLA Piper summary](https://www.dlapiperdataprotection.com/index.html?c=QA&t=law) |
| Data hosting | Keep health data in Qatar to be safe: Google Cloud (Doha region) or Microsoft Azure (Qatar Central) both have local data centres. Confirm Ministry of Public Health rules with a lawyer before launch |
| Licensing | Only MOPH-licensed dietitians should give consultations; store licence numbers and expiry and alert before expiry. If you run a clinic, check MOPH rules on telehealth and medical records |
| App stores | Publish under a Qatar-registered company account (CR) on Apple App Store and Google Play; app must include privacy policy and account deletion |

Sources: [DLA Piper: Data protection in Qatar](https://www.dlapiperdataprotection.com/index.html?c=QA&t=law), [SADAD: payment platforms in Qatar](https://sadad.qa/en/full-stack-payment-platforms-qatar/).

## Roadmap and MVP

The MVP (consultations, diet plans, payments, tracking) can go live in about 4 months; meal subscriptions and delivery follow in Phase 2. Durations are estimates for a team of 4 to 6 people.

| Phase | Time (estimate) | Includes |
| --- | --- | --- |
| 0. Discovery + design | 3 to 4 weeks | Workshops, final scope; wireframes, UI design; gateway + WhatsApp accounts applied; privacy permit started |
| **1. MVP** | 10 to 12 weeks | Customers, dietitians; bookings, diet plans; payments, basic chat; progress, reminders; basic reports |
| 2. Meals + delivery | 8 weeks | Packages, subscriptions; menu builder; kitchen sheets, labels; driver app, routes; video consults |
| 3. Growth | 6 to 8 weeks, ongoing | Loyalty, referrals; recipes, programs; wearable sync; advanced analytics; multi-branch, AI ideas |

Gate before Phase 2: MVP used by real customers for 4+ weeks and payments working end to end.

**MVP scope**

- Admin panel: dashboard, customers, dietitians, staff and roles, appointments calendar, services and prices, payments and invoices, basic reports, settings
- Customer app: OTP login, health questionnaire, book and pay, my diet plan, log weight and progress, chat with dietitian, notifications, profile, Arabic/English
- Dietitian: web consultation screen, plan builder with templates and food database, client list, chat
- Integrations: one payment gateway, WhatsApp template messages, push, SMS OTP

**Suggested team**

| Role | Count | Phase |
| --- | --- | --- |
| Project manager / business analyst | 1 | All |
| UI/UX designer | 1 | Phase 0–1, part-time later |
| Backend developer | 1–2 | All |
| Flutter developer | 1 | Phase 1 onwards |
| Frontend (Next.js) developer | 1 | Phase 1 onwards |
| QA tester | 1 (part-time) | Phase 1 onwards |
| Dietitian advisor (from your business) | 1 (part-time) | Food database, templates, testing |

Running costs to plan for: cloud hosting, Apple developer account (USD 99/year), Google Play (USD 25 once), WhatsApp conversation fees, SMS, payment gateway fees per transaction, video call minutes.

## Next steps and open questions

Six answers from the business will fix the MVP scope and the first designs.

- [ ] Do you run your own kitchen and delivery, or only consultations and diet plans for now?
- [ ] One branch or several? Any plan to expand to other GCC countries?
- [ ] How many dietitians and customers today, and expected in 1 year?
- [ ] Clinic visits, online video, or both?
- [ ] Which payment gateway or bank do you already use?
- [ ] Brand name, logo and colours ready?

After these answers: confirm the MVP scope, then start wireframes for the 10 most-used screens (customer home, booking, diet plan, progress, admin dashboard, customer profile, calendar, plan builder, payments, reports).
