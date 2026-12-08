-- Wellness CRM: core database
-- PostgreSQL 16. Tables are grouped into schemas by area:
--   auth    staff accounts and roles
--   crm     customers, dietitians, leads, appointments, meal plans, measurements
--   billing packages, subscriptions, payments, invoice numbers
--   audit   who changed what, and when
--   report  read-only views the API uses for totals and reports

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS crm;
CREATE SCHEMA IF NOT EXISTS billing;
CREATE SCHEMA IF NOT EXISTS audit;
CREATE SCHEMA IF NOT EXISTS report;

-- ---------- auth ----------
CREATE TYPE auth.role AS ENUM ('Admin','Manager','Receptionist','Dietitian','Accountant');

CREATE TABLE auth.staff (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  email         text NOT NULL CHECK (length(email) <= 120),
  phone         text CHECK (length(phone) <= 30),
  role          auth.role NOT NULL,
  password_hash text,
  is_active     boolean NOT NULL DEFAULT true,
  token_version integer NOT NULL DEFAULT 0,       -- bump to log a user out everywhere
  failed_logins integer NOT NULL DEFAULT 0,
  locked_until  timestamptz,
  last_login_at timestamptz,
  notes         text CHECK (length(notes) <= 2000),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX staff_email_uq ON auth.staff (lower(email));

-- ---------- crm ----------
CREATE TABLE crm.dietitians (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id   uuid UNIQUE REFERENCES auth.staff(id) ON DELETE SET NULL,  -- their login, if any
  name       text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  phone      text CHECK (length(phone) <= 30),
  email      text CHECK (length(email) <= 120),
  specialty  text CHECK (length(specialty) <= 120),
  languages  text CHECK (length(languages) <= 120),
  work_days  text CHECK (length(work_days) <= 120),
  work_hours text CHECK (length(work_hours) <= 120),
  licence_no text CHECK (length(licence_no) <= 60),           -- MOPH licence
  licence_expiry date,
  fee_qar    numeric(10,2) CHECK (fee_qar >= 0),
  status     text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','On leave','Inactive')),
  notes      text CHECK (length(notes) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE crm.customers (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  phone        text NOT NULL CHECK (length(phone) BETWEEN 1 AND 30),
  email        text CHECK (length(email) <= 120),
  gender       text CHECK (gender IN ('Female','Male')),
  dob          date CHECK (dob > '1900-01-01'),
  area         text CHECK (length(area) <= 120),
  nationality  text CHECK (length(nationality) <= 60),
  height_cm    numeric(5,1) CHECK (height_cm BETWEEN 30 AND 260),
  target_kg    numeric(5,1) CHECK (target_kg BETWEEN 10 AND 400),
  goal         text CHECK (goal IN ('Weight loss','Weight gain','Muscle gain','Diabetes care','PCOS','Heart health','Sports nutrition','Pregnancy','General wellness')),
  dietitian_id uuid REFERENCES crm.dietitians(id) ON DELETE SET NULL,
  status       text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','On hold','Completed','Inactive')),
  -- health data: only roles allowed by the API can read these columns
  conditions   text CHECK (length(conditions) <= 2000),
  allergies    text CHECK (length(allergies) <= 2000),
  notes        text CHECK (length(notes) <= 2000),
  lead_source  text CHECK (length(lead_source) <= 60),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customers_dietitian_idx ON crm.customers (dietitian_id);
CREATE INDEX customers_status_idx ON crm.customers (status);
CREATE INDEX customers_name_idx ON crm.customers (lower(name));

CREATE TABLE crm.measurements (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES crm.customers(id) ON DELETE CASCADE,
  measured_on date NOT NULL,
  weight_kg   numeric(5,1) NOT NULL CHECK (weight_kg BETWEEN 10 AND 400),
  body_fat_pct numeric(4,1) CHECK (body_fat_pct BETWEEN 1 AND 80),
  waist_cm    numeric(5,1) CHECK (waist_cm BETWEEN 20 AND 300),
  created_by  uuid REFERENCES auth.staff(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX measurements_customer_idx ON crm.measurements (customer_id, measured_on);

CREATE TABLE crm.appointments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id  uuid NOT NULL REFERENCES crm.customers(id) ON DELETE CASCADE,
  dietitian_id uuid REFERENCES crm.dietitians(id) ON DELETE SET NULL,
  starts_on    date NOT NULL,
  starts_at    time NOT NULL,
  type         text CHECK (type IN ('Initial consultation','Follow-up','Body composition (InBody)','Online call')),
  mode         text CHECK (mode IN ('Clinic','Online','Home visit')),
  status       text NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled','Completed','No-show','Cancelled')),
  notes        text CHECK (length(notes) <= 2000),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX appointments_day_idx ON crm.appointments (starts_on, starts_at);
CREATE INDEX appointments_customer_idx ON crm.appointments (customer_id);

CREATE TABLE crm.meal_plans (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id  uuid NOT NULL REFERENCES crm.customers(id) ON DELETE CASCADE,
  dietitian_id uuid REFERENCES crm.dietitians(id) ON DELETE SET NULL,
  title        text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  starts_on    date,
  ends_on      date CHECK (ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on),
  calories     integer CHECK (calories BETWEEN 0 AND 10000),
  protein_g    integer CHECK (protein_g BETWEEN 0 AND 1000),
  carbs_g      integer CHECK (carbs_g BETWEEN 0 AND 2000),
  fat_g        integer CHECK (fat_g BETWEEN 0 AND 1000),
  water_l      numeric(3,1) CHECK (water_l BETWEEN 0 AND 10),
  breakfast    text CHECK (length(breakfast) <= 2000),
  lunch        text CHECK (length(lunch) <= 2000),
  dinner       text CHECK (length(dinner) <= 2000),
  snacks       text CHECK (length(snacks) <= 2000),
  notes        text CHECK (length(notes) <= 2000),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX meal_plans_customer_idx ON crm.meal_plans (customer_id);

-- ---------- billing ----------
CREATE TABLE billing.packages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  days       integer NOT NULL CHECK (days BETWEEN 1 AND 3650),
  price_qar  numeric(10,2) NOT NULL CHECK (price_qar >= 0),
  sessions   integer CHECK (sessions BETWEEN 0 AND 1000),
  status     text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Retired')),
  notes      text CHECK (length(notes) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE billing.subscriptions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id  uuid NOT NULL REFERENCES crm.customers(id) ON DELETE RESTRICT,
  package_id   uuid NOT NULL REFERENCES billing.packages(id) ON DELETE RESTRICT,
  starts_on    date NOT NULL,
  ends_on      date NOT NULL CHECK (ends_on >= starts_on),
  price_qar    numeric(10,2) NOT NULL CHECK (price_qar >= 0),
  discount_qar numeric(10,2) NOT NULL DEFAULT 0 CHECK (discount_qar >= 0),
  hold         text NOT NULL DEFAULT 'Normal' CHECK (hold IN ('Normal','Frozen','Cancelled')),
  notes        text CHECK (length(notes) <= 2000),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX subscriptions_customer_idx ON billing.subscriptions (customer_id);
CREATE INDEX subscriptions_end_idx ON billing.subscriptions (ends_on);

CREATE SEQUENCE billing.invoice_seq START 1;

CREATE TABLE billing.payments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no      text NOT NULL UNIQUE DEFAULT ('INV-' || lpad(nextval('billing.invoice_seq')::text, 5, '0')),
  customer_id     uuid NOT NULL REFERENCES crm.customers(id) ON DELETE RESTRICT,
  subscription_id uuid REFERENCES billing.subscriptions(id) ON DELETE SET NULL,
  paid_on         date NOT NULL,
  amount_qar      numeric(10,2) NOT NULL CHECK (amount_qar > 0),
  method          text NOT NULL CHECK (method IN ('Cash','Card','Bank transfer','Fawran','Payment link')),
  notes           text CHECK (length(notes) <= 2000),
  created_by      uuid REFERENCES auth.staff(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_day_idx ON billing.payments (paid_on);
CREATE INDEX payments_sub_idx ON billing.payments (subscription_id);
CREATE INDEX payments_customer_idx ON billing.payments (customer_id);

-- ---------- crm.leads (needs billing.packages) ----------
CREATE TABLE crm.leads (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  phone        text CHECK (length(phone) <= 30),
  source       text CHECK (source IN ('Instagram','WhatsApp','TikTok','Google','Referral','Walk-in','Website','Event')),
  package_id   uuid REFERENCES billing.packages(id) ON DELETE SET NULL,
  stage        text NOT NULL DEFAULT 'New' CHECK (stage IN ('New','Contacted','Consult booked','Won','Lost')),
  follow_up_on date,
  owner_id     uuid REFERENCES auth.staff(id) ON DELETE SET NULL,
  customer_id  uuid REFERENCES crm.customers(id) ON DELETE SET NULL,  -- set when converted
  notes        text CHECK (length(notes) <= 2000),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX leads_followup_idx ON crm.leads (follow_up_on) WHERE stage NOT IN ('Won','Lost');

-- ---------- audit ----------
CREATE TABLE audit.log (
  id         bigserial PRIMARY KEY,
  at         timestamptz NOT NULL DEFAULT now(),
  staff_id   uuid,
  action     text NOT NULL,            -- create, update, delete, login, login_failed, logout
  entity     text,
  record_id  text,
  before     jsonb,
  after      jsonb,
  ip         inet
);
CREATE INDEX audit_at_idx ON audit.log (at DESC);
CREATE INDEX audit_record_idx ON audit.log (entity, record_id);

-- keep updated_at current
CREATE FUNCTION audit.touch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['auth.staff','crm.dietitians','crm.customers','crm.appointments','crm.meal_plans','crm.leads',
                           'billing.packages','billing.subscriptions','billing.payments'] LOOP
    EXECUTE format('CREATE TRIGGER touch BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION audit.touch()', t);
  END LOOP;
END $$;
