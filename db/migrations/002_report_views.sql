-- Views that do the business maths in the database, so the API and the browser never have to.
-- current_date follows the session time zone; the API connects with timezone=Asia/Qatar.

CREATE VIEW report.subscription_balance AS
SELECT s.id,
       s.customer_id,
       s.package_id,
       s.starts_on,
       s.ends_on,
       s.hold,
       greatest(s.price_qar - s.discount_qar, 0)                                   AS total_qar,
       coalesce(p.paid, 0)                                                         AS paid_qar,
       CASE WHEN s.hold = 'Cancelled' THEN 0
            ELSE greatest(s.price_qar - s.discount_qar - coalesce(p.paid, 0), 0) END AS due_qar,
       CASE WHEN s.hold = 'Cancelled' THEN 'Cancelled'
            WHEN s.hold = 'Frozen'    THEN 'Frozen'
            WHEN s.starts_on > current_date THEN 'Upcoming'
            WHEN s.ends_on   < current_date THEN 'Expired'
            ELSE 'Active' END                                                       AS state
FROM billing.subscriptions s
LEFT JOIN (SELECT subscription_id, sum(amount_qar) AS paid
           FROM billing.payments WHERE subscription_id IS NOT NULL
           GROUP BY subscription_id) p ON p.subscription_id = s.id;

CREATE VIEW report.customer_progress AS
SELECT c.id AS customer_id,
       first_m.weight_kg AS first_kg,
       last_m.weight_kg  AS current_kg,
       last_m.measured_on AS last_measured_on,
       CASE WHEN c.height_cm > 0 AND last_m.weight_kg IS NOT NULL
            THEN round(last_m.weight_kg / ((c.height_cm / 100.0) ^ 2), 1) END AS bmi,
       CASE WHEN last_m.weight_kg IS NOT NULL AND first_m.weight_kg IS NOT NULL
            THEN last_m.weight_kg - first_m.weight_kg END                     AS change_kg,
       CASE WHEN last_m.weight_kg IS NOT NULL AND c.target_kg IS NOT NULL
            THEN last_m.weight_kg - c.target_kg END                           AS to_target_kg,
       CASE WHEN c.dob IS NOT NULL THEN date_part('year', age(current_date, c.dob))::int END AS age
FROM crm.customers c
LEFT JOIN LATERAL (SELECT weight_kg FROM crm.measurements m WHERE m.customer_id = c.id
                   ORDER BY measured_on, created_at LIMIT 1) first_m ON true
LEFT JOIN LATERAL (SELECT weight_kg, measured_on FROM crm.measurements m WHERE m.customer_id = c.id
                   ORDER BY measured_on DESC, created_at DESC LIMIT 1) last_m ON true;
