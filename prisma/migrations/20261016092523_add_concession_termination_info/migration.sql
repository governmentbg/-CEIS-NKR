-- CreateEnum
CREATE TYPE "ConcessionTerminationInfoStatus" AS ENUM ('DRAFT', 'READY_FOR_DOWNLOAD', 'READY_FOR_SIGN', 'SIGNED', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "ConcessionTerminationInfoDocumentStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ConcessionTerminationLegalBasis" AS ENUM ('TERM_EXPIRATION', 'INSOLVENCY', 'MUTUAL_AGREEMENT', 'PUBLIC_SAFETY_RISK', 'OTHER_CONTRACTUAL_GROUND', 'OBJECTIVE_IMPOSSIBILITY', 'COURT_ARBITRATION_DECISION', 'MINING_NOT_STARTED', 'CONCESSIONAIRE_TERMINATED', 'STATE_ENTERPRISE_TERMINATED', 'STATE_ENTERPRISE_PROHIBITION_BREACH', 'STATE_ENTERPRISE_OTHER_CONDITION', 'SUSPENSION_CAUSE_NOT_REMOVED', 'ENVIRONMENTAL_REQUIREMENTS_BREACH', 'OTHER', 'EXCLUSION_AT_SIGNING', 'OBJECT_DESTROYED', 'COMPANY_TERMINATED', 'COURT_TERMINATION', 'EXCLUSION_NOT_REPORTED', 'EXCLUSION_MEASURES_NOT_TAKEN', 'RESTRUCTURING_WITHOUT_CONSENT', 'RESTRUCTURING_CONSENT_REFUSED', 'CONTRACT_BREACH', 'OTHER_LEGAL_GROUND', 'CONTRACT_INVALID');

-- CreateEnum
CREATE TYPE "ConcessionTerminationBreachingParty" AS ENUM ('CONCESSIONAIRE', 'GRANTOR');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateConcessionTerminationInfo';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'GenerateConcessionTerminationInfoDocument';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'AttachConcessionTerminationInfoSignedDocument';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'RemoveConcessionTerminationInfoSignedDocument';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'PublishConcessionTerminationInfo';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'DeleteConcessionTerminationInfo';

-- CreateTable
CREATE TABLE "concession_termination_info" (
    "id" UUID NOT NULL,
    "concessionId" UUID NOT NULL,
    "law" "ConcessionLaw" NOT NULL,
    "status" "ConcessionTerminationInfoStatus" NOT NULL DEFAULT 'DRAFT',
    "depositName" TEXT,
    "depositSections" TEXT,
    "resourceType" TEXT,
    "terminationDate" DATE,
    "legalBasis" "ConcessionTerminationLegalBasis",
    "otherContractualBasis" TEXT,
    "additionalInformation" TEXT,
    "signatoryName" TEXT,
    "actName" TEXT,
    "actNumber" TEXT,
    "actDate" DATE,
    "stateEnterpriseOtherCondition" TEXT,
    "otherBasis" TEXT,
    "objectAcceptanceDate" DATE,
    "handoverProtocolNumber" TEXT,
    "handoverProtocolDate" DATE,
    "breachingParty" "ConcessionTerminationBreachingParty",
    "otherLegalBasis" TEXT,
    "signedDocumentId" UUID,
    "publishedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_termination_info_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concession_termination_info_document" (
    "id" UUID NOT NULL,
    "concessionTerminationInfoId" UUID NOT NULL,
    "status" "ConcessionTerminationInfoDocumentStatus" NOT NULL DEFAULT 'ACTIVE',
    "documentId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_termination_info_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "concession_termination_info_concessionId_key" ON "concession_termination_info"("concessionId");

-- CreateIndex
CREATE UNIQUE INDEX "concession_termination_info_signedDocumentId_key" ON "concession_termination_info"("signedDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "concession_termination_info_document_documentId_key" ON "concession_termination_info_document"("documentId");

-- CreateIndex
CREATE INDEX "concession_termination_info_document_concessionTerminationI_idx" ON "concession_termination_info_document"("concessionTerminationInfoId");

-- AddForeignKey
ALTER TABLE "concession_termination_info" ADD CONSTRAINT "concession_termination_info_concessionId_fkey" FOREIGN KEY ("concessionId") REFERENCES "concession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_termination_info" ADD CONSTRAINT "concession_termination_info_signedDocumentId_fkey" FOREIGN KEY ("signedDocumentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_termination_info_document" ADD CONSTRAINT "concession_termination_info_document_concessionTermination_fkey" FOREIGN KEY ("concessionTerminationInfoId") REFERENCES "concession_termination_info"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_termination_info_document" ADD CONSTRAINT "concession_termination_info_document_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- At most one ACTIVE generated PDF per termination information. Prisma cannot
-- express a WHERE-filtered unique index, so this is written by hand; a later
-- `prisma migrate dev` may emit a DROP INDEX for it, which must be removed.
CREATE UNIQUE INDEX "concession_termination_info_document_one_active"
    ON "concession_termination_info_document" ("concessionTerminationInfoId")
    WHERE "status" = 'ACTIVE';

-- Only ЗПБ and ЗУЧК concessions file termination information; the publication
-- date and the signed document are tied to the statuses that carry them, in
-- both directions. Prisma cannot express a CHECK, so these are written by hand.
ALTER TABLE "concession_termination_info"
    ADD CONSTRAINT "concession_termination_info_law_check"
        CHECK ("law" IN ('ZPB', 'ZUCHK')),
    ADD CONSTRAINT "concession_termination_info_published_check"
        CHECK (("status" = 'PUBLISHED') = ("publishedAt" IS NOT NULL)),
    ADD CONSTRAINT "concession_termination_info_signed_check"
        CHECK (("status" IN ('SIGNED', 'PUBLISHED')) = ("signedDocumentId" IS NOT NULL));
