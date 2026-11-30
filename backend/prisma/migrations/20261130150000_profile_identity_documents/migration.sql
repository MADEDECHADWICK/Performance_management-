ALTER TABLE "profiles"
  ADD COLUMN "id_number" TEXT,
  ADD COLUMN "national_insurance_number" TEXT;

CREATE UNIQUE INDEX "profiles_id_number_key" ON "profiles"("id_number");
CREATE UNIQUE INDEX "profiles_national_insurance_number_key" ON "profiles"("national_insurance_number");
