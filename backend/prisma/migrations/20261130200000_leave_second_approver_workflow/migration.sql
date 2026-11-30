ALTER TYPE "LeaveRequestStatus" ADD VALUE IF NOT EXISTS 'pending_second_approver_approval';
ALTER TYPE "LeaveApprovalStageType" ADD VALUE IF NOT EXISTS 'second_approver';

ALTER TABLE "leave_approval_steps"
  ADD COLUMN IF NOT EXISTS "due_at" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "leave_second_approvers" (
  "id" SERIAL NOT NULL,
  "employee_profile_id" INTEGER NOT NULL,
  "approver_profile_id" INTEGER NOT NULL,
  "created_by_profile_id" INTEGER,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "leave_second_approvers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "leave_second_approvers_employee_profile_id_key"
  ON "leave_second_approvers"("employee_profile_id");

CREATE INDEX IF NOT EXISTS "leave_second_approvers_approver_profile_id_is_active_idx"
  ON "leave_second_approvers"("approver_profile_id", "is_active");

ALTER TABLE "leave_second_approvers"
  ADD CONSTRAINT "leave_second_approvers_employee_profile_id_fkey"
  FOREIGN KEY ("employee_profile_id") REFERENCES "profiles"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "leave_second_approvers"
  ADD CONSTRAINT "leave_second_approvers_approver_profile_id_fkey"
  FOREIGN KEY ("approver_profile_id") REFERENCES "profiles"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "leave_second_approvers"
  ADD CONSTRAINT "leave_second_approvers_created_by_profile_id_fkey"
  FOREIGN KEY ("created_by_profile_id") REFERENCES "profiles"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
