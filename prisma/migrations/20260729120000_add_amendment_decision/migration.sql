-- CreateEnum
CREATE TYPE "AmendmentDecisionStatus" AS ENUM ('DRAFT', 'READY_FOR_SIGN', 'SIGNED');

-- CreateEnum
CREATE TYPE "AmendmentDecisionLegalBasis" AS ENUM ('ART_79_4_5', 'ART_81_2', 'ART_94_2_3');

-- CreateEnum
CREATE TYPE "AmendmentDecisionDocumentStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateTable
CREATE TABLE "amendment_decision" (
    "id" UUID NOT NULL,
    "procedureId" UUID NOT NULL,
    "status" "AmendmentDecisionStatus" NOT NULL DEFAULT 'DRAFT',
    "legalBasisCorrection" "AmendmentDecisionLegalBasis"[],
    "additionalLegalBasis" TEXT,
    "factualCircumstances" TEXT,
    "hasDocumentationChanges" BOOLEAN,
    "documentationChanges" JSONB,
    "additionalDispositiveItems" TEXT[],
    "signatoryName" TEXT,
    "signedAmendmentDecisionDocumentId" UUID,
    "decisionNumber" TEXT,
    "decisionDate" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "amendment_decision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amendment_decision_document" (
    "id" UUID NOT NULL,
    "amendmentDecisionId" UUID NOT NULL,
    "status" "AmendmentDecisionDocumentStatus" NOT NULL DEFAULT 'ACTIVE',
    "documentId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "amendment_decision_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "amendment_decision_procedureId_key" ON "amendment_decision"("procedureId");

-- CreateIndex
CREATE INDEX "amendment_decision_document_amendmentDecisionId_idx" ON "amendment_decision_document"("amendmentDecisionId");

-- AddForeignKey
ALTER TABLE "amendment_decision" ADD CONSTRAINT "amendment_decision_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "procedure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amendment_decision_document" ADD CONSTRAINT "amendment_decision_document_amendmentDecisionId_fkey" FOREIGN KEY ("amendmentDecisionId") REFERENCES "amendment_decision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amendment_decision_document" ADD CONSTRAINT "amendment_decision_document_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
