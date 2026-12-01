-- CreateEnum
CREATE TYPE "TerminationDecisionStatus" AS ENUM ('DRAFT', 'READY_FOR_APPROVAL', 'SENT_FOR_APPROVAL', 'APPROVED', 'SIGNED');

-- CreateEnum
CREATE TYPE "TerminationDecisionDocumentType" AS ENUM ('COUNCIL_APPROVAL', 'CONCEDENT_SIGNATURE');

-- CreateEnum
CREATE TYPE "TerminationDecisionDocumentStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "TerminationDecisionType" AS ENUM ('TERMINATE_ONLY', 'TERMINATE_AND_REPEAT_PROCEDURE', 'TERMINATE_AND_NEW_PROCEDURE');

-- CreateEnum
CREATE TYPE "TerminationLegalBasis" AS ENUM ('ART117_1_1', 'ART117_1_2_ART102_1_3', 'ART117_1_3', 'ART117_1_4', 'ART117_1_5', 'ART117_1_6', 'ART117_1_7_ART115A_1_2_1', 'ART117_2_SENTENCE1_ART29_3', 'ART117_2_SENTENCE2');

-- CreateEnum
CREATE TYPE "NewProcedureOpeningNoticeType" AS ENUM ('CONCESSION_NOTICE', 'PRIOR_INFORMATION_NOTICE', 'NATIONAL_NOTICE');

-- CreateEnum
CREATE TYPE "RepeatProcedureConditionType" AS ENUM ('SAME_CONDITIONS_EXCEPT_DEADLINES', 'WITH_APPROVED_CHANGES');

-- CreateTable
CREATE TABLE "termination_decision" (
    "id" UUID NOT NULL,
    "procedureId" UUID NOT NULL,
    "isForProcedureAboveEuropeanThreshold" BOOLEAN NOT NULL,
    "isForOpenProcedure" BOOLEAN NOT NULL,
    "status" "TerminationDecisionStatus" NOT NULL DEFAULT 'DRAFT',
    "terminationDecisionType" "TerminationDecisionType",
    "terminationLegalBasis" "TerminationLegalBasis",
    "additionalLegalBasis" TEXT,
    "factualCircumstances" TEXT,
    "motives" TEXT,
    "additionalDispositiveItems" TEXT[],
    "newProcedureConcessionName" TEXT,
    "newProcedureOpeningNoticeType" "NewProcedureOpeningNoticeType",
    "hasContractEntryConditions" BOOLEAN,
    "contractEntryConditions" JSONB,
    "repeatProcedureConditionType" "RepeatProcedureConditionType",
    "openingNoticeChanges" JSONB,
    "documentationChanges" JSONB,
    "approvalActAuthority" TEXT,
    "approvalActNumber" TEXT,
    "approvalActDate" TIMESTAMPTZ(3),
    "signatoryName" TEXT,
    "signedTerminationDecisionDocumentId" UUID,
    "decisionNumber" TEXT,
    "decisionDate" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "termination_decision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "termination_decision_document" (
    "id" UUID NOT NULL,
    "terminationDecisionId" UUID NOT NULL,
    "type" "TerminationDecisionDocumentType" NOT NULL,
    "status" "TerminationDecisionDocumentStatus" NOT NULL DEFAULT 'ACTIVE',
    "documentId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "termination_decision_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "termination_decision_procedureId_key" ON "termination_decision"("procedureId");

-- CreateIndex
CREATE INDEX "termination_decision_document_terminationDecisionId_idx" ON "termination_decision_document"("terminationDecisionId");

-- AddForeignKey
ALTER TABLE "termination_decision" ADD CONSTRAINT "termination_decision_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "procedure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "termination_decision_document" ADD CONSTRAINT "termination_decision_document_terminationDecisionId_fkey" FOREIGN KEY ("terminationDecisionId") REFERENCES "termination_decision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "termination_decision_document" ADD CONSTRAINT "termination_decision_document_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
