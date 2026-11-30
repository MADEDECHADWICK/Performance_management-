-- Replace per-item onboarding policies with section-level manuals.
CREATE TABLE "onboarding_policy_sections" (
    "id" SERIAL NOT NULL,
    "section_key" TEXT NOT NULL,
    "section_label" TEXT NOT NULL,
    "summary" TEXT,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "items" JSONB NOT NULL DEFAULT '[]',
    "document_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "onboarding_policy_sections_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "onboarding_policy_sections_section_key_key"
    ON "onboarding_policy_sections"("section_key");

CREATE INDEX "onboarding_policy_sections_order_index_idx"
    ON "onboarding_policy_sections"("order_index");

ALTER TABLE "onboarding_policy_sections"
    ADD CONSTRAINT "onboarding_policy_sections_document_id_fkey"
    FOREIGN KEY ("document_id") REFERENCES "documents"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

DROP TABLE "onboarding_policies";
