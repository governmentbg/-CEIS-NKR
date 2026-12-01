-- CreateEnum
CREATE TYPE "ConcessionaireSelectionDecisionStatus" AS ENUM ('DRAFT', 'READY_FOR_DOWNLOAD', 'READY_FOR_SIGN', 'SIGNED');

-- CreateEnum
CREATE TYPE "ConcessionaireSelectionDecisionDocumentStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ContractSigningSubject" AS ENUM ('AWARDED_PARTICIPANT', 'PROJECT_COMPANY_ART21', 'PUBLIC_PRIVATE_COMPANY_ART22');

-- CreateTable
CREATE TABLE "concessionaire_selection_decision" (
    "id" UUID NOT NULL,
    "procedureId" UUID NOT NULL,
    "status" "ConcessionaireSelectionDecisionStatus" NOT NULL DEFAULT 'DRAFT',
    "additionalLegalBasis" TEXT,
    "commissionProtocolNumber" TEXT,
    "commissionProtocolDate" TIMESTAMPTZ(3),
    "commissionAppointmentAct" TEXT,
    "otherFactualCircumstances" TEXT,
    "awardedParticipantName" TEXT,
    "awardedParticipantRegistrationData" TEXT,
    "awardedParticipantNationality" TEXT,
    "awardedParticipantIsGroup" BOOLEAN,
    "awardedParticipantGroupMembers" JSONB,
    "awardedParticipantGroupRepresentative" TEXT,
    "technicalFunctionalRequirements" TEXT[],
    "concessionValue" DECIMAL(15,2),
    "otherFinancialEconomicRequirements" TEXT[],
    "legalRequirements" TEXT[],
    "contractSigningSubject" "ContractSigningSubject",
    "contractSigningTermDays" INTEGER,
    "additionalDispositiveItems" TEXT[],
    "motives" TEXT,
    "signatoryName" TEXT,
    "signedDocumentId" UUID,
    "decisionNumber" TEXT,
    "decisionDate" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concessionaire_selection_decision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concessionaire_selection_decision_document" (
    "id" UUID NOT NULL,
    "concessionaireSelectionDecisionId" UUID NOT NULL,
    "status" "ConcessionaireSelectionDecisionDocumentStatus" NOT NULL DEFAULT 'ACTIVE',
    "documentId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concessionaire_selection_decision_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "concessionaire_selection_decision_procedureId_key" ON "concessionaire_selection_decision"("procedureId");

-- CreateIndex
CREATE UNIQUE INDEX "concessionaire_selection_decision_signedDocumentId_key" ON "concessionaire_selection_decision"("signedDocumentId");

-- CreateIndex
CREATE INDEX "concessionaire_selection_decision_document_decisionId_idx" ON "concessionaire_selection_decision_document"("concessionaireSelectionDecisionId");

-- CreateIndex
-- At most one ACTIVE generated document per decision; archived versions stay as
-- history. Prisma cannot express a WHERE-filtered unique index in the schema.
CREATE UNIQUE INDEX "concessionaire_selection_decision_document_active_partial_unique" ON "concessionaire_selection_decision_document"("concessionaireSelectionDecisionId") WHERE "status" = 'ACTIVE';

-- AddForeignKey
ALTER TABLE "concessionaire_selection_decision" ADD CONSTRAINT "concessionaire_selection_decision_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "procedure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concessionaire_selection_decision" ADD CONSTRAINT "concessionaire_selection_decision_signedDocumentId_fkey" FOREIGN KEY ("signedDocumentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concessionaire_selection_decision_document" ADD CONSTRAINT "concessionaire_selection_decision_document_decisionId_fkey" FOREIGN KEY ("concessionaireSelectionDecisionId") REFERENCES "concessionaire_selection_decision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concessionaire_selection_decision_document" ADD CONSTRAINT "concessionaire_selection_decision_document_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
