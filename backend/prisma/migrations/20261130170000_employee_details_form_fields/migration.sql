ALTER TABLE "profiles"
  ADD COLUMN "marital_status" TEXT,
  ADD COLUMN "number_of_children" INTEGER,
  ADD COLUMN "emergency_contacts" JSONB,
  ADD COLUMN "beneficiary_contacts" JSONB,
  ADD COLUMN "bank_details" JSONB,
  ADD COLUMN "helb_loan" JSONB,
  ADD COLUMN "professional_memberships" JSONB,
  ADD COLUMN "residential_details" JSONB,
  ADD COLUMN "other_personal_disclosures" JSONB;
