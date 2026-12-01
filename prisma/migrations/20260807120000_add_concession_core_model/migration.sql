-- CreateEnum
CREATE TYPE "ConcessionLaw" AS ENUM ('ZK', 'ZUCHK', 'ZPB', 'ZV');

-- CreateEnum
CREATE TYPE "ConcessionStatus" AS ENUM ('DRAFT', 'PENDING_PUBLICATION', 'OPEN', 'COMPLETED', 'TERMINATED');

-- CreateEnum
CREATE TYPE "ConcessionSubjectKind" AS ENUM ('CONSTRUCTION', 'SERVICES', 'USE', 'MINERAL_WATER', 'SEA_BEACH', 'UNDERGROUND_RESOURCES', 'NATURAL_RESOURCES');

-- CreateEnum
CREATE TYPE "ConcessionDocumentType" AS ENUM ('CONTRACT_ORIGINAL', 'CONTRACT_ANNEX', 'SELECTION_DECISION', 'GRANT_DECISION', 'SUBCONTRACTING_INFO', 'CONTRACT_EXECUTION_INFO', 'OTHER');

-- CreateEnum
CREATE TYPE "ConcessionDocumentStatus" AS ENUM ('ACTIVE', 'DELETED');

-- CreateEnum
CREATE TYPE "ConcessionPublicationKind" AS ENUM ('AWARD_NOTICE');

-- CreateTable
CREATE TABLE "concession" (
    "id" UUID NOT NULL,
    "concedentOrganizationId" UUID NOT NULL,
    "law" "ConcessionLaw" NOT NULL,
    "status" "ConcessionStatus" NOT NULL DEFAULT 'DRAFT',
    "procedureId" UUID,
    "procedurePublicationNumber" TEXT,
    "publicationNumber" TEXT,
    "concessionName" TEXT NOT NULL,
    "isAboveEuropeanThreshold" BOOLEAN,
    "concessionSubjectType" "ConcessionSubjectKind" NOT NULL,
    "constructionSubTypes" TEXT[],
    "servicesSubTypes" TEXT[],
    "subjectShortDescription" TEXT,
    "objectSettlement" TEXT,
    "objectMunicipality" TEXT,
    "objectNutsCode" TEXT,
    "objectShortDescription" TEXT,
    "concessionTerritory" TEXT,
    "geoLat" DOUBLE PRECISION,
    "geoLng" DOUBLE PRECISION,
    "concessionaireName" TEXT,
    "concessionaireRegistrationData" TEXT,
    "concessionaireNationality" TEXT,
    "concessionaireIsGroup" BOOLEAN,
    "concessionaireGroupMembers" JSONB,
    "concessionaireGroupRepresentative" TEXT,
    "contractValueEur" DECIMAL(15,2),
    "contractSignedOn" DATE,
    "contractStartsOn" DATE,
    "contractDurationMonths" INTEGER,
    "jointConcedentOrganizationId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concession_document" (
    "id" UUID NOT NULL,
    "concessionId" UUID NOT NULL,
    "type" "ConcessionDocumentType" NOT NULL,
    "description" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "status" "ConcessionDocumentStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concession_document_entry" (
    "id" UUID NOT NULL,
    "concessionDocumentId" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "activeUntil" TIMESTAMPTZ(3),
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_document_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concession_publication" (
    "id" UUID NOT NULL,
    "concessionId" UUID NOT NULL,
    "publicationFormId" UUID NOT NULL,
    "formKey" TEXT NOT NULL,
    "kind" "ConcessionPublicationKind" NOT NULL DEFAULT 'AWARD_NOTICE',
    "status" "PublicationFormStatus" NOT NULL DEFAULT 'draft',
    "noticeIdentifier" TEXT,
    "publicationNumber" TEXT,
    "publishedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_publication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "concession_procedureId_key" ON "concession"("procedureId");

-- CreateIndex
CREATE INDEX "concession_concedentOrganizationId_idx" ON "concession"("concedentOrganizationId");

-- CreateIndex
CREATE INDEX "concession_jointConcedentOrganizationId_idx" ON "concession"("jointConcedentOrganizationId");

-- CreateIndex
CREATE INDEX "concession_publicationNumber_idx" ON "concession"("publicationNumber");

-- CreateIndex
CREATE INDEX "concession_document_concessionId_idx" ON "concession_document"("concessionId");

-- CreateIndex
CREATE INDEX "concession_document_entry_concessionDocumentId_idx" ON "concession_document_entry"("concessionDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "concession_publication_publicationFormId_key" ON "concession_publication"("publicationFormId");

-- CreateIndex
CREATE INDEX "concession_publication_concessionId_idx" ON "concession_publication"("concessionId");

-- AddForeignKey
ALTER TABLE "concession" ADD CONSTRAINT "concession_concedentOrganizationId_fkey" FOREIGN KEY ("concedentOrganizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession" ADD CONSTRAINT "concession_jointConcedentOrganizationId_fkey" FOREIGN KEY ("jointConcedentOrganizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_document" ADD CONSTRAINT "concession_document_concessionId_fkey" FOREIGN KEY ("concessionId") REFERENCES "concession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_document_entry" ADD CONSTRAINT "concession_document_entry_concessionDocumentId_fkey" FOREIGN KEY ("concessionDocumentId") REFERENCES "concession_document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_document_entry" ADD CONSTRAINT "concession_document_entry_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_publication" ADD CONSTRAINT "concession_publication_concessionId_fkey" FOREIGN KEY ("concessionId") REFERENCES "concession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Makes the `ЗК ⟺ born from a procedure` rule structural rather than
-- conditional: a ЗК concession is only ever created by the procedure-completion
-- handler and always carries the procedure's threshold, while a special-law
-- concession has neither. Prisma cannot express a CHECK in the schema.
ALTER TABLE "concession" ADD CONSTRAINT "concession_law_origin_check" CHECK (
    ("law" = 'ZK') = ("procedureId" IS NOT NULL)
    AND ("law" = 'ZK') = ("isAboveEuropeanThreshold" IS NOT NULL)
);

-- Enforce a single active entry per concession document. Deactivated rows set
-- activeUntil, so historical versions accumulate freely. Prisma cannot express a
-- partial unique index in the schema, so it is created manually here.
CREATE UNIQUE INDEX "concession_document_entry_active_key"
    ON "concession_document_entry" ("concessionDocumentId")
    WHERE "activeUntil" IS NULL;
