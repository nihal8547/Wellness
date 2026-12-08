-- Sample data for trying the CRM. Loaded only when SEED_SAMPLE=true and the database has no customers.
-- Names start with "Sample:" so they are easy to find and delete. Prices are placeholders.
-- Dates are relative to today, so the dashboard always has something to show.

INSERT INTO billing.packages (id, name, days, price_qar, sessions, notes) VALUES
 ('00000000-0000-4000-8000-000000000101','Starter 1 month',30,1200,2,'Sample package. Set your real price.'),
 ('00000000-0000-4000-8000-000000000102','Transform 3 months',90,3200,6,'Sample package.'),
 ('00000000-0000-4000-8000-000000000103','Single consultation',1,350,1,'Sample package.');

INSERT INTO crm.dietitians (id, name, phone, specialty, languages, work_days, work_hours, fee_qar) VALUES
 ('00000000-0000-4000-8000-000000000201','Sample: Dr. Aisha Rahman','55000001','Weight management, PCOS','English, Arabic','Sun-Thu','9:00-17:00',350),
 ('00000000-0000-4000-8000-000000000202','Sample: Rahul Menon','55000002','Diabetes, sports nutrition','English, Malayalam, Hindi','Sat-Wed','12:00-20:00',300);

INSERT INTO crm.customers (id, name, phone, gender, dob, area, nationality, height_cm, target_kg, goal, dietitian_id, allergies, notes) VALUES
 ('00000000-0000-4000-8000-000000000301','Sample: Fatima Al-Kuwari','55001111','Female','1992-04-12','Al Waab','Qatari',162,65,'Weight loss','00000000-0000-4000-8000-000000000201','Lactose','Sample record.'),
 ('00000000-0000-4000-8000-000000000302','Sample: Mohammed Saleh','55002222','Male','1985-09-03','Lusail','Egyptian',178,85,'Diabetes care','00000000-0000-4000-8000-000000000202',NULL,'Sample record.'),
 ('00000000-0000-4000-8000-000000000303','Sample: Anjali Nair','55003333','Female','1996-01-20','Al Sadd','Indian',158,58,'PCOS','00000000-0000-4000-8000-000000000201',NULL,'Sample record.');
UPDATE crm.customers SET conditions = 'Type 2 diabetes, on metformin' WHERE id = '00000000-0000-4000-8000-000000000302';

INSERT INTO crm.measurements (customer_id, measured_on, weight_kg) VALUES
 ('00000000-0000-4000-8000-000000000301', current_date - 64, 84.0),
 ('00000000-0000-4000-8000-000000000301', current_date - 43, 82.1),
 ('00000000-0000-4000-8000-000000000301', current_date - 22, 80.2),
 ('00000000-0000-4000-8000-000000000301', current_date - 1, 78.5),
 ('00000000-0000-4000-8000-000000000302', current_date - 23, 96.0),
 ('00000000-0000-4000-8000-000000000303', current_date - 98, 64.0);

INSERT INTO billing.subscriptions (id, customer_id, package_id, starts_on, ends_on, price_qar, discount_qar) VALUES
 ('00000000-0000-4000-8000-000000000401','00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000102', current_date - 64, current_date + 25, 3200, 200),
 ('00000000-0000-4000-8000-000000000402','00000000-0000-4000-8000-000000000302','00000000-0000-4000-8000-000000000101', current_date - 23, current_date + 6, 1200, 0),
 ('00000000-0000-4000-8000-000000000403','00000000-0000-4000-8000-000000000303','00000000-0000-4000-8000-000000000102', current_date - 98, current_date - 9, 3200, 0);

INSERT INTO billing.payments (customer_id, subscription_id, paid_on, amount_qar, method, notes) VALUES
 ('00000000-0000-4000-8000-000000000303','00000000-0000-4000-8000-000000000403', current_date - 98, 3200, 'Bank transfer', NULL),
 ('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000401', current_date - 64, 1500, 'Card', NULL),
 ('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000401', current_date - 33, 1000, 'Fawran', NULL),
 ('00000000-0000-4000-8000-000000000302','00000000-0000-4000-8000-000000000402', current_date - 23, 1200, 'Cash', NULL),
 ('00000000-0000-4000-8000-000000000301', NULL, current_date - 6, 350, 'Card', 'Extra InBody session');

INSERT INTO crm.appointments (customer_id, dietitian_id, starts_on, starts_at, type, mode, status) VALUES
 ('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000201', current_date, '10:30','Follow-up','Clinic','Scheduled'),
 ('00000000-0000-4000-8000-000000000302','00000000-0000-4000-8000-000000000202', current_date, '16:00','Online call','Online','Scheduled'),
 ('00000000-0000-4000-8000-000000000303','00000000-0000-4000-8000-000000000201', current_date - 11, '11:00','Follow-up','Clinic','No-show'),
 ('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000201', current_date - 22, '10:00','Body composition (InBody)','Clinic','Completed');

INSERT INTO crm.meal_plans (customer_id, dietitian_id, title, starts_on, ends_on, calories, protein_g, carbs_g, fat_g, water_l, breakfast, lunch, dinner, snacks, notes) VALUES
 ('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000201','1,500 kcal lactose-free plan', current_date - 1, current_date + 25, 1500, 110, 140, 50, 2.5,
  'Oats with almond milk, berries, 1 boiled egg','Grilled chicken, quinoa, salad with olive oil','Baked hammour, steamed vegetables','Apple and 10 almonds','Sample plan.');

INSERT INTO crm.leads (name, phone, source, package_id, stage, follow_up_on, notes) VALUES
 ('Sample: Noora','55004444','Instagram','00000000-0000-4000-8000-000000000102','Contacted', current_date, 'Asked about the weight loss package.'),
 ('Sample: Joseph','55005555','Referral','00000000-0000-4000-8000-000000000103','New', current_date + 1, 'Referred by Mohammed.'),
 ('Sample: Hessa','55006666','WhatsApp','00000000-0000-4000-8000-000000000101','Won', NULL, 'Converted.');
