'use strict';
// Every record type the CRM manages: its table, form fields, list columns, search and filters.
// The browser receives finished forms and finished table rows from here; it does no business logic.

const GOALS = ['Weight loss', 'Weight gain', 'Muscle gain', 'Diabetes care', 'PCOS', 'Heart health', 'Sports nutrition', 'Pregnancy', 'General wellness'];
const F = (k, l, t = 'text', o = {}) => Object.assign({ k, l, t }, o);

const E = {
  customers: {
    table: 'crm.customers', one: 'Customer', title: 'Customers', area: 'customers',
    fields: [
      F('name', 'Full name', 'text', { req: 1 }), F('phone', 'Phone', 'tel', { req: 1 }), F('email', 'Email', 'email'),
      F('gender', 'Gender', 'enum', { o: ['Female', 'Male'] }), F('dob', 'Date of birth', 'date'), F('area', 'Area'),
      F('nationality', 'Nationality', 'text', { max: 60 }), F('height_cm', 'Height (cm)', 'num', { min: 30, max: 260 }),
      F('target_kg', 'Target weight (kg)', 'num', { min: 10, max: 400 }), F('goal', 'Goal', 'enum', { o: GOALS }),
      F('dietitian_id', 'Dietitian', 'ref', { ref: 'dietitians' }),
      F('status', 'Status', 'enum', { o: ['Active', 'On hold', 'Completed', 'Inactive'], req: 1, def: 'Active' }),
      F('conditions', 'Medical conditions', 'textarea', { health: 1, w: 1 }), F('allergies', 'Allergies / dislikes', 'textarea', { health: 1, w: 1 }),
      F('notes', 'Notes', 'textarea', { w: 1 })
    ],
    from: 'crm.customers x LEFT JOIN crm.dietitians d ON d.id = x.dietitian_id',
    select: 'x.id, x.name, x.phone, x.goal, d.name AS dietitian, x.status',
    columns: [['name', 'Full name', 'strong'], ['phone', 'Phone'], ['goal', 'Goal'], ['dietitian', 'Dietitian'], ['status', 'Status', 'pill']],
    search: ['x.name', 'x.phone', 'x.email', 'd.name'], filter: { col: 'x.status', label: 'All statuses', o: ['Active', 'On hold', 'Completed', 'Inactive'] },
    order: 'lower(x.name)', scope: 'x.dietitian_id', link: 'customer'
  },

  dietitians: {
    table: 'crm.dietitians', one: 'Dietitian', title: 'Dietitians', area: 'dietitians',
    fields: [
      F('name', 'Full name', 'text', { req: 1 }), F('phone', 'Phone', 'tel'), F('email', 'Email', 'email'),
      F('specialty', 'Specialty'), F('languages', 'Languages'), F('work_days', 'Working days'), F('work_hours', 'Working hours'),
      F('licence_no', 'MOPH licence no.', 'text', { max: 60 }), F('licence_expiry', 'Licence expiry', 'date'),
      F('fee_qar', 'Consult fee (QAR)', 'num', { min: 0, max: 100000 }),
      F('staff_id', 'Login account', 'ref', { ref: 'staff' }),
      F('status', 'Status', 'enum', { o: ['Active', 'On leave', 'Inactive'], req: 1, def: 'Active' }),
      F('notes', 'Notes', 'textarea', { w: 1 })
    ],
    from: 'crm.dietitians x',
    select: `x.id, x.name, x.specialty, x.languages, x.work_days, x.status,
             (SELECT count(*) FROM crm.customers c WHERE c.dietitian_id = x.id AND c.status <> 'Inactive') AS clients`,
    columns: [['name', 'Full name', 'strong'], ['specialty', 'Specialty'], ['languages', 'Languages'], ['work_days', 'Working days'], ['clients', 'Clients', 'num'], ['status', 'Status', 'pill']],
    search: ['x.name', 'x.specialty', 'x.languages'], filter: { col: 'x.status', label: 'All statuses', o: ['Active', 'On leave', 'Inactive'] },
    order: 'lower(x.name)'
  },

  appointments: {
    table: 'crm.appointments', one: 'Appointment', title: 'Appointments', area: 'appointments',
    fields: [
      F('customer_id', 'Customer', 'ref', { ref: 'customers', req: 1 }), F('dietitian_id', 'Dietitian', 'ref', { ref: 'dietitians' }),
      F('starts_on', 'Date', 'date', { req: 1, def: 'today' }), F('starts_at', 'Time', 'time', { req: 1 }),
      F('type', 'Type', 'enum', { o: ['Initial consultation', 'Follow-up', 'Body composition (InBody)', 'Online call'] }),
      F('mode', 'Mode', 'enum', { o: ['Clinic', 'Online', 'Home visit'] }),
      F('status', 'Status', 'enum', { o: ['Scheduled', 'Completed', 'No-show', 'Cancelled'], req: 1, def: 'Scheduled' }),
      F('notes', 'Notes', 'textarea', { w: 1 })
    ],
    from: 'crm.appointments x JOIN crm.customers c ON c.id = x.customer_id LEFT JOIN crm.dietitians d ON d.id = x.dietitian_id',
    select: "x.id, x.starts_on, to_char(x.starts_at, 'HH24:MI') AS starts_at, c.name AS customer, d.name AS dietitian, x.type, x.status",
    columns: [['starts_on', 'Date', 'date'], ['starts_at', 'Time'], ['customer', 'Customer', 'strong'], ['dietitian', 'Dietitian'], ['type', 'Type'], ['status', 'Status', 'pill']],
    search: ['c.name', 'd.name', 'x.type'], filter: { col: 'x.status', label: 'All statuses', o: ['Scheduled', 'Completed', 'No-show', 'Cancelled'] },
    order: 'x.starts_on DESC, x.starts_at DESC', scope: 'c.dietitian_id', customerCol: 'x.customer_id'
  },

  plans: {
    table: 'crm.meal_plans', one: 'Meal plan', title: 'Meal plans', area: 'plans',
    fields: [
      F('customer_id', 'Customer', 'ref', { ref: 'customers', req: 1 }), F('dietitian_id', 'Dietitian', 'ref', { ref: 'dietitians' }),
      F('title', 'Title', 'text', { req: 1 }), F('starts_on', 'Start', 'date', { def: 'today' }), F('ends_on', 'End', 'date'),
      F('calories', 'Calories', 'int', { min: 0, max: 10000 }), F('protein_g', 'Protein (g)', 'int', { min: 0, max: 1000 }),
      F('carbs_g', 'Carbs (g)', 'int', { min: 0, max: 2000 }), F('fat_g', 'Fat (g)', 'int', { min: 0, max: 1000 }),
      F('water_l', 'Water (L)', 'num', { min: 0, max: 10 }),
      F('breakfast', 'Breakfast', 'textarea'), F('lunch', 'Lunch', 'textarea'), F('dinner', 'Dinner', 'textarea'), F('snacks', 'Snacks', 'textarea'),
      F('notes', 'Notes', 'textarea', { w: 1 })
    ],
    from: 'crm.meal_plans x JOIN crm.customers c ON c.id = x.customer_id LEFT JOIN crm.dietitians d ON d.id = x.dietitian_id',
    select: "x.id, x.title, c.name AS customer, d.name AS dietitian, x.starts_on, x.ends_on, CASE WHEN x.calories IS NOT NULL THEN to_char(x.calories, 'FM999,999') || ' kcal' END AS calories",
    columns: [['title', 'Title', 'strong'], ['customer', 'Customer'], ['dietitian', 'Dietitian'], ['starts_on', 'Start', 'date'], ['ends_on', 'End', 'date'], ['calories', 'Calories', 'num']],
    search: ['x.title', 'c.name', 'd.name'], order: 'x.starts_on DESC NULLS LAST', scope: 'c.dietitian_id', customerCol: 'x.customer_id'
  },

  packages: {
    table: 'billing.packages', one: 'Package', title: 'Packages', area: 'packages',
    fields: [
      F('name', 'Title', 'text', { req: 1 }), F('days', 'Duration (days)', 'int', { req: 1, min: 1, max: 3650 }),
      F('price_qar', 'Price (QAR)', 'num', { req: 1, min: 0, max: 1000000 }), F('sessions', 'Consultations included', 'int', { min: 0, max: 1000 }),
      F('status', 'Status', 'enum', { o: ['Active', 'Retired'], req: 1, def: 'Active' }), F('notes', 'Notes', 'textarea', { w: 1 })
    ],
    from: 'billing.packages x',
    select: "x.id, x.name, x.days || ' days' AS duration, x.price_qar, x.sessions, (SELECT count(*) FROM billing.subscriptions s WHERE s.package_id = x.id) AS sold, x.status",
    columns: [['name', 'Title', 'strong'], ['duration', 'Duration', 'num'], ['price_qar', 'Price', 'qar'], ['sessions', 'Sessions', 'num'], ['sold', 'Sold', 'num'], ['status', 'Status', 'pill']],
    search: ['x.name'], filter: { col: 'x.status', label: 'All statuses', o: ['Active', 'Retired'] }, order: 'x.price_qar'
  },

  subscriptions: {
    table: 'billing.subscriptions', one: 'Subscription', title: 'Subscriptions', area: 'subscriptions',
    fields: [
      F('customer_id', 'Customer', 'ref', { ref: 'customers', req: 1 }), F('package_id', 'Package', 'ref', { ref: 'packages', req: 1 }),
      F('starts_on', 'Start', 'date', { req: 1, def: 'today' }), F('ends_on', 'End (blank = from package)', 'date'),
      F('price_qar', 'Price (blank = package price)', 'num', { min: 0, max: 1000000 }), F('discount_qar', 'Discount (QAR)', 'num', { min: 0, max: 1000000 }),
      F('hold', 'Status', 'enum', { o: ['Normal', 'Frozen', 'Cancelled'], req: 1, def: 'Normal' }), F('notes', 'Notes', 'textarea', { w: 1 })
    ],
    from: 'billing.subscriptions x JOIN report.subscription_balance b ON b.id = x.id JOIN crm.customers c ON c.id = x.customer_id JOIN billing.packages p ON p.id = x.package_id',
    select: 'x.id, c.name AS customer, p.name AS package, x.starts_on, x.ends_on, b.total_qar, b.paid_qar, b.due_qar, b.state',
    columns: [['customer', 'Customer', 'strong'], ['package', 'Package'], ['starts_on', 'Start', 'date'], ['ends_on', 'End', 'date'], ['total_qar', 'Total', 'qar'], ['paid_qar', 'Paid', 'qar'], ['due_qar', 'Due', 'due'], ['state', 'Status', 'pill']],
    search: ['c.name', 'p.name'], filter: { col: 'b.state', label: 'All statuses', o: ['Active', 'Upcoming', 'Expired', 'Frozen', 'Cancelled'] },
    order: 'x.starts_on DESC', customerCol: 'x.customer_id'
  },

  payments: {
    table: 'billing.payments', one: 'Payment', title: 'Payments', area: 'payments',
    fields: [
      F('customer_id', 'Customer', 'ref', { ref: 'customers', req: 1, refresh: 1 }), F('subscription_id', 'Subscription', 'ref', { ref: 'subscriptions', refresh: 1 }),
      F('paid_on', 'Date', 'date', { req: 1, def: 'today' }), F('amount_qar', 'Amount (QAR)', 'num', { req: 1, min: 0.01, max: 1000000 }),
      F('method', 'Method', 'enum', { o: ['Cash', 'Card', 'Bank transfer', 'Fawran', 'Payment link'], req: 1, def: 'Cash' }),
      F('notes', 'Notes', 'textarea', { w: 1 })
    ],
    from: 'billing.payments x JOIN crm.customers c ON c.id = x.customer_id LEFT JOIN billing.subscriptions s ON s.id = x.subscription_id LEFT JOIN billing.packages p ON p.id = s.package_id',
    select: 'x.id, x.invoice_no, x.paid_on, c.name AS customer, p.name AS package, x.method, x.amount_qar',
    columns: [['invoice_no', 'Invoice', 'strong'], ['paid_on', 'Date', 'date'], ['customer', 'Customer'], ['package', 'Package'], ['method', 'Method'], ['amount_qar', 'Amount', 'qar']],
    search: ['x.invoice_no', 'c.name', 'p.name'], filter: { col: 'x.method', label: 'All methods', o: ['Cash', 'Card', 'Bank transfer', 'Fawran', 'Payment link'] },
    order: 'x.paid_on DESC, x.created_at DESC', customerCol: 'x.customer_id'
  },

  leads: {
    table: 'crm.leads', one: 'Lead', title: 'Leads', area: 'leads',
    fields: [
      F('name', 'Full name', 'text', { req: 1 }), F('phone', 'Phone', 'tel'),
      F('source', 'Source', 'enum', { o: ['Instagram', 'WhatsApp', 'TikTok', 'Google', 'Referral', 'Walk-in', 'Website', 'Event'] }),
      F('package_id', 'Interest', 'ref', { ref: 'packages' }),
      F('stage', 'Stage', 'enum', { o: ['New', 'Contacted', 'Consult booked', 'Won', 'Lost'], req: 1, def: 'New' }),
      F('follow_up_on', 'Follow-up date', 'date', { def: 'tomorrow' }), F('owner_id', 'Assigned to', 'ref', { ref: 'staff' }),
      F('notes', 'Notes', 'textarea', { w: 1 })
    ],
    from: 'crm.leads x LEFT JOIN billing.packages p ON p.id = x.package_id LEFT JOIN auth.staff s ON s.id = x.owner_id',
    select: "x.id, x.name, x.phone, x.source, p.name AS package, x.stage, x.follow_up_on, (x.follow_up_on <= current_date AND x.stage NOT IN ('Won','Lost')) AS overdue, s.name AS owner",
    columns: [['name', 'Full name', 'strong'], ['phone', 'Phone'], ['source', 'Source'], ['package', 'Interest'], ['stage', 'Stage', 'pill'], ['follow_up_on', 'Follow-up', 'followup'], ['owner', 'Assigned to']],
    search: ['x.name', 'x.phone', 'x.notes'], filter: { col: 'x.stage', label: 'All stages', o: ['New', 'Contacted', 'Consult booked', 'Won', 'Lost'] },
    order: 'x.follow_up_on NULLS LAST, x.created_at DESC'
  },

  staff: {
    table: 'auth.staff', one: 'Staff member', title: 'Staff', area: 'staff',
    fields: [
      F('name', 'Full name', 'text', { req: 1 }), F('email', 'Email (login)', 'email', { req: 1 }), F('phone', 'Phone', 'tel'),
      F('role', 'Role', 'enum', { o: ['Admin', 'Manager', 'Receptionist', 'Dietitian', 'Accountant'], req: 1, def: 'Receptionist' }),
      F('is_active', 'Status', 'bool', { o: [['true', 'Active'], ['false', 'Inactive']], req: 1, def: 'true' }),
      F('password', 'Password (10+ characters)', 'password'), F('notes', 'Notes', 'textarea', { w: 1 })
    ],
    from: 'auth.staff x',
    select: "x.id, x.name, x.role, x.email, x.phone, CASE WHEN x.is_active THEN 'Active' ELSE 'Inactive' END AS status, to_char(x.last_login_at AT TIME ZONE 'Asia/Qatar', 'YYYY-MM-DD') AS last_login",
    columns: [['name', 'Full name', 'strong'], ['role', 'Role'], ['email', 'Email'], ['phone', 'Phone'], ['status', 'Status', 'pill'], ['last_login', 'Last sign-in', 'date']],
    search: ['x.name', 'x.email', 'x.phone'], filter: { col: 'x.role::text', label: 'All roles', o: ['Admin', 'Manager', 'Receptionist', 'Dietitian', 'Accountant'] },
    order: 'lower(x.name)'
  }
};

// Label queries for dropdowns. Customers respect the dietitian scope.
const OPTIONS = {
  customers: { sql: "SELECT x.id, x.name AS label FROM crm.customers x WHERE x.status <> 'Inactive' OR x.id = $1", order: 'lower(x.name)', scope: 'x.dietitian_id' },
  dietitians: { sql: "SELECT x.id, x.name AS label FROM crm.dietitians x WHERE x.status <> 'Inactive' OR x.id = $1", order: 'lower(x.name)' },
  packages: { sql: "SELECT x.id, x.name || ' (QAR ' || to_char(x.price_qar, 'FM999,999') || ')' AS label FROM billing.packages x WHERE x.status = 'Active' OR x.id = $1", order: 'x.price_qar' },
  staff: { sql: 'SELECT x.id, x.name AS label FROM auth.staff x WHERE x.is_active OR x.id = $1', order: 'lower(x.name)' },
  subscriptions: {
    sql: `SELECT x.id, p.name || ' · ' || to_char(x.starts_on, 'DD Mon YYYY') || CASE WHEN b.due_qar > 0 THEN ' · due QAR ' || to_char(b.due_qar, 'FM999,999') ELSE '' END AS label
          FROM billing.subscriptions x JOIN billing.packages p ON p.id = x.package_id JOIN report.subscription_balance b ON b.id = x.id
          WHERE (x.customer_id = $2 OR x.id = $1)`, order: 'x.starts_on DESC'
  }
};

module.exports = { E, OPTIONS, GOALS };
