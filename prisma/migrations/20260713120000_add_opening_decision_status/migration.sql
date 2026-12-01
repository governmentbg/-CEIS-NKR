CREATE TYPE "OpeningDecisionStatus" AS ENUM ('DRAFT', 'READY_FOR_APPROVAL', 'SENT_FOR_APPROVAL', 'APPROVED', 'SIGNED');

ALTER TABLE "opening_decision" ADD COLUMN "status" "OpeningDecisionStatus" NOT NULL DEFAULT 'DRAFT';
