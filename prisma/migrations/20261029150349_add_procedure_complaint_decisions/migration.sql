-- CreateEnum
CREATE TYPE "ProcedureComplaintDecisionStatus" AS ENUM ('UPHELD', 'REJECTED', 'PRELIMINARY_EXECUTION');

-- AlterEnum
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'AddProcedureComplaintDecisionRulings';

-- AlterEnum
ALTER TYPE "ProcedureComplaintStatus" ADD VALUE 'PUBLISHED';

-- CreateTable
CREATE TABLE "procedure_complaint_decision" (
    "id" UUID NOT NULL,
    "procedureComplaintId" UUID NOT NULL,
    "reviewBody" "ComplaintReviewBody" NOT NULL,
    "decisionNumber" TEXT NOT NULL,
    "decisionDate" TIMESTAMPTZ(3) NOT NULL,
    "status" "ProcedureComplaintDecisionStatus" NOT NULL,
    "documentId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "procedure_complaint_decision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procedure_complaint_decision_ruling" (
    "id" UUID NOT NULL,
    "procedureComplaintDecisionId" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "procedure_complaint_decision_ruling_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "procedure_complaint_decision_documentId_key" ON "procedure_complaint_decision"("documentId");

-- CreateIndex
CREATE INDEX "procedure_complaint_decision_procedureComplaintId_idx" ON "procedure_complaint_decision"("procedureComplaintId");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_complaint_decision_ruling_documentId_key" ON "procedure_complaint_decision_ruling"("documentId");

-- CreateIndex
CREATE INDEX "procedure_complaint_decision_ruling_procedureComplaintDecis_idx" ON "procedure_complaint_decision_ruling"("procedureComplaintDecisionId");

-- AddForeignKey
ALTER TABLE "procedure_complaint_decision" ADD CONSTRAINT "procedure_complaint_decision_procedureComplaintId_fkey" FOREIGN KEY ("procedureComplaintId") REFERENCES "procedure_complaint"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint_decision" ADD CONSTRAINT "procedure_complaint_decision_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint_decision_ruling" ADD CONSTRAINT "procedure_complaint_decision_ruling_procedureComplaintDeci_fkey" FOREIGN KEY ("procedureComplaintDecisionId") REFERENCES "procedure_complaint_decision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint_decision_ruling" ADD CONSTRAINT "procedure_complaint_decision_ruling_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
