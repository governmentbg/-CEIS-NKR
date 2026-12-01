-- CreateEnum
CREATE TYPE "ProcedureComplaintStatus" AS ENUM ('DRAFT', 'FILLED', 'IN_PROGRESS', 'UPHELD', 'REJECTED', 'PRELIMINARY_EXECUTION');

-- CreateEnum
CREATE TYPE "ComplainantType" AS ENUM ('NATURAL_PERSON', 'LEGAL_ENTITY');

-- CreateEnum
CREATE TYPE "ComplaintReviewBody" AS ENUM ('CPC', 'SAC', 'ADMINISTRATIVE_COURT', 'OTHER');

-- CreateEnum
CREATE TYPE "ComplaintLegalBasis" AS ENUM ('ART_47_ZK', 'ART_48_ZK', 'ART_49_ZK');

-- CreateEnum
CREATE TYPE "ComplaintSubject" AS ENUM ('OPENING_DECISION', 'NOTICE', 'DOCUMENTATION', 'CONDITIONS', 'CRITERIA', 'OTHER');

-- AlterTable
ALTER TABLE "procedure" ADD COLUMN     "awaitsResumeOnAmendmentApply" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "suspendedFromStatus" "ProcedureStatus";

-- CreateTable
CREATE TABLE "procedure_complaint" (
    "id" UUID NOT NULL,
    "procedureId" UUID NOT NULL,
    "status" "ProcedureComplaintStatus" NOT NULL DEFAULT 'DRAFT',
    "complainantType" "ComplainantType",
    "complainantName" TEXT,
    "complainantId" TEXT,
    "complainantRepresentative" TEXT,
    "complainantAddress" TEXT,
    "complainantEmail" TEXT,
    "isParticipant" BOOLEAN,
    "complaintRegNumber" TEXT,
    "complaintSubmitDate" TIMESTAMPTZ(3),
    "complaintReceiptDate" TIMESTAMPTZ(3),
    "reviewBody" "ComplaintReviewBody",
    "reviewBodyOther" TEXT,
    "legalBasis" "ComplaintLegalBasis"[],
    "complaintSubject" "ComplaintSubject"[],
    "complaintSubjectOther" TEXT,
    "description" TEXT,
    "complaintDocumentId" UUID,
    "receiptDocumentId" UUID,
    "decisionNumber" TEXT,
    "decisionDate" TIMESTAMPTZ(3),
    "decisionDocumentId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "procedure_complaint_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "procedure_complaint_complaintDocumentId_key" ON "procedure_complaint"("complaintDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_complaint_receiptDocumentId_key" ON "procedure_complaint"("receiptDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_complaint_decisionDocumentId_key" ON "procedure_complaint"("decisionDocumentId");

-- CreateIndex
CREATE INDEX "procedure_complaint_procedureId_idx" ON "procedure_complaint"("procedureId");

-- AddForeignKey
ALTER TABLE "procedure_complaint" ADD CONSTRAINT "procedure_complaint_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "procedure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint" ADD CONSTRAINT "procedure_complaint_complaintDocumentId_fkey" FOREIGN KEY ("complaintDocumentId") REFERENCES "document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint" ADD CONSTRAINT "procedure_complaint_receiptDocumentId_fkey" FOREIGN KEY ("receiptDocumentId") REFERENCES "document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint" ADD CONSTRAINT "procedure_complaint_decisionDocumentId_fkey" FOREIGN KEY ("decisionDocumentId") REFERENCES "document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- At most one live complaint per procedure. Terminal complaints (UPHELD,
-- REJECTED, PRELIMINARY_EXECUTION) accumulate freely, so a procedure keeps its
-- full appeal history. Prisma cannot express a WHERE-filtered unique in the
-- schema, so it is created manually here. See
-- docs/adr/0005-procedure-complaints.md.
CREATE UNIQUE INDEX "procedure_complaint_one_live_per_procedure"
    ON "procedure_complaint" ("procedureId")
    WHERE "status" IN ('DRAFT', 'FILLED', 'IN_PROGRESS');
