UPDATE "onboarding_policy_sections"
SET
  "items" = '["History of the firm","Vision","Mission","Firm’s Services","Organization structure and departments","Introduction to the management team (Partners and Team leaders)"]'::jsonb,
  "order_index" = 1,
  "updated_at" = CURRENT_TIMESTAMP
WHERE "section_key" = 'firm_orientation';

INSERT INTO "onboarding_policy_sections"
  ("section_key", "section_label", "summary", "order_index", "items", "updated_at")
VALUES
  (
    'firm_culture',
    'Firm’s culture',
    'Read the firm culture manual and acknowledge each area it covers.',
    2,
    '["Firm’s culture","Culture manual","Time management","Dress code","Email & Phone etiquette","Brand book and brand guidelines","Laptop policy"]'::jsonb,
    CURRENT_TIMESTAMP
  )
ON CONFLICT ("section_key") DO UPDATE SET
  "section_label" = EXCLUDED."section_label",
  "summary" = EXCLUDED."summary",
  "order_index" = EXCLUDED."order_index",
  "items" = EXCLUDED."items",
  "updated_at" = CURRENT_TIMESTAMP;

UPDATE "onboarding_policy_sections" SET "order_index" = 3, "updated_at" = CURRENT_TIMESTAMP WHERE "section_key" = 'hr_policies';
UPDATE "onboarding_policy_sections" SET "order_index" = 4, "updated_at" = CURRENT_TIMESTAMP WHERE "section_key" = 'finance_policies';
UPDATE "onboarding_policy_sections" SET "order_index" = 5, "updated_at" = CURRENT_TIMESTAMP WHERE "section_key" = 'performance_management';

ALTER TABLE "profiles"
  ADD COLUMN IF NOT EXISTS "postal_address" TEXT,
  ADD COLUMN IF NOT EXISTS "postal_code" TEXT,
  ADD COLUMN IF NOT EXISTS "alternative_contact" TEXT,
  ADD COLUMN IF NOT EXISTS "children" JSONB;
