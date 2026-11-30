ALTER TABLE "position_roles"
  ADD COLUMN IF NOT EXISTS "billable_threshold" DECIMAL(5,4) NOT NULL DEFAULT 0.8;

INSERT INTO "position_roles" ("name", "billing_rate", "cost_rate", "billable_threshold", "is_active", "updatedAt")
VALUES
  ('GMP', 70000, 70000, 0.50, true, CURRENT_TIMESTAMP),
  ('Partners', 20000, 20000, 0.50, true, CURRENT_TIMESTAMP),
  ('Directors', 10000, 10000, 0.60, true, CURRENT_TIMESTAMP),
  ('Associate Directors', 9000, 9000, 0.60, true, CURRENT_TIMESTAMP),
  ('Senior Managers', 7000, 7000, 0.65, true, CURRENT_TIMESTAMP),
  ('Managers', 6000, 6000, 0.70, true, CURRENT_TIMESTAMP),
  ('Assistant Managers', 5000, 5000, 0.80, true, CURRENT_TIMESTAMP),
  ('Seniors', 4000, 4000, 0.80, true, CURRENT_TIMESTAMP),
  ('Semi-Seniors', 3000, 3000, 0.80, true, CURRENT_TIMESTAMP),
  ('Associates', 2000, 2000, 0.80, true, CURRENT_TIMESTAMP),
  ('Interns & Attachees', 1000, 1000, 0.80, true, CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO UPDATE SET
  "billing_rate" = EXCLUDED."billing_rate",
  "cost_rate" = EXCLUDED."cost_rate",
  "billable_threshold" = EXCLUDED."billable_threshold",
  "is_active" = true,
  "updatedAt" = CURRENT_TIMESTAMP;
