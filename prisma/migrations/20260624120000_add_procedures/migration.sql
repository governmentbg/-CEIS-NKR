CREATE TYPE "ProcedureStatus" AS ENUM ('DRAFT', 'PENDING_PUBLICATION', 'OPEN_SUBMISSION', 'OPEN_EVALUATION', 'SUSPENDED', 'COMPLETED', 'TERMINATED');

CREATE TYPE "ConcessionSubjectType" AS ENUM ('CONSTRUCTION', 'SERVICES');

CREATE TYPE "ProcedureType" AS ENUM ('OPEN', 'COMPETITIVE_NEGOTIATION', 'COMPETITIVE_DIALOGUE', 'SOCIAL_SPECIFIC');

CREATE TABLE "procedure" (
    "id"                       UUID NOT NULL,
    "concedentOrganizationId"  UUID NOT NULL,
    "status"                   "ProcedureStatus" NOT NULL DEFAULT 'DRAFT',
    "concessionName"           TEXT NOT NULL,
    "isAboveEuropeanThreshold" BOOLEAN NOT NULL,
    "concessionSubjectType"    "ConcessionSubjectType",
    "constructionSubTypes"     TEXT[] NOT NULL DEFAULT '{}',
    "servicesSubTypes"         TEXT[] NOT NULL DEFAULT '{}',
    "isSectorActivity"         BOOLEAN,
    "isReservedConcession"     BOOLEAN,
    "subjectShortDescription"  TEXT,
    "cpvMain"                  TEXT,
    "cpvAdditional"            TEXT[] NOT NULL DEFAULT '{}',
    "businessActivities"       TEXT,
    "objectSettlement"         TEXT,
    "objectMunicipality"       TEXT,
    "objectNutsCode"           TEXT,
    "objectShortDescription"   TEXT,
    "concessionTerritory"      TEXT,
    "hasAccessories"           BOOLEAN,
    "accessoriesDescription"   TEXT,
    "geoLat"                   DOUBLE PRECISION,
    "geoLng"                   DOUBLE PRECISION,
    "estimatedValueEur"        DECIMAL(15,2),
    "maxDurationMonths"        INTEGER,
    "durationCanChangeByOffer" BOOLEAN,
    "procedureType"            "ProcedureType",
    "submissionDeadline"       TIMESTAMPTZ(3),
    "awardCriteria"            JSONB,
    "euFunded"                 BOOLEAN,
    "euProjectInfo"            TEXT,
    "createdAt"                TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId"          UUID NOT NULL,
    "updatedAt"                TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId"          UUID NOT NULL,

    CONSTRAINT "procedure_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "procedure_concedentOrganizationId_idx" ON "procedure"("concedentOrganizationId");

ALTER TABLE "procedure" ADD CONSTRAINT "procedure_concedentOrganizationId_fkey"
    FOREIGN KEY ("concedentOrganizationId")
    REFERENCES "organization"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
