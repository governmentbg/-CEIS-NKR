-- CreateTable
CREATE TABLE "concession_joint_concedent" (
    "id" UUID NOT NULL,
    "concessionId" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "concession_joint_concedent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procedure_joint_concedent" (
    "id" UUID NOT NULL,
    "procedureId" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "procedure_joint_concedent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "concession_joint_concedent_organizationId_idx" ON "concession_joint_concedent"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "concession_joint_concedent_concessionId_organizationId_key" ON "concession_joint_concedent"("concessionId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "concession_joint_concedent_concessionId_position_key" ON "concession_joint_concedent"("concessionId", "position");

-- CreateIndex
CREATE INDEX "procedure_joint_concedent_organizationId_idx" ON "procedure_joint_concedent"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_joint_concedent_procedureId_organizationId_key" ON "procedure_joint_concedent"("procedureId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_joint_concedent_procedureId_position_key" ON "procedure_joint_concedent"("procedureId", "position");

-- AddForeignKey
ALTER TABLE "concession_joint_concedent" ADD CONSTRAINT "concession_joint_concedent_concessionId_fkey" FOREIGN KEY ("concessionId") REFERENCES "concession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_joint_concedent" ADD CONSTRAINT "concession_joint_concedent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_joint_concedent" ADD CONSTRAINT "procedure_joint_concedent_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "procedure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_joint_concedent" ADD CONSTRAINT "procedure_joint_concedent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill: move each existing single joint concedent into its join table as
-- the first (and only) joint concedent, so no joint procedure or concession
-- silently turns single-concedent when the old column is dropped.
INSERT INTO "procedure_joint_concedent" ("id", "procedureId", "organizationId", "position")
SELECT uuidv7(), "p"."id", "p"."jointConcedentOrganizationId", 0
FROM "procedure" "p"
WHERE "p"."jointConcedentOrganizationId" IS NOT NULL
AND NOT EXISTS (
    SELECT 1 FROM "procedure_joint_concedent" "pjc"
    WHERE "pjc"."procedureId" = "p"."id"
);

INSERT INTO "concession_joint_concedent" ("id", "concessionId", "organizationId", "position")
SELECT uuidv7(), "c"."id", "c"."jointConcedentOrganizationId", 0
FROM "concession" "c"
WHERE "c"."jointConcedentOrganizationId" IS NOT NULL
AND NOT EXISTS (
    SELECT 1 FROM "concession_joint_concedent" "cjc"
    WHERE "cjc"."concessionId" = "c"."id"
);

DO $$
DECLARE
    "missingProcedureCount" integer;
    "missingConcessionCount" integer;
BEGIN
    SELECT count(*) INTO "missingProcedureCount"
    FROM "procedure" "p"
    WHERE "p"."jointConcedentOrganizationId" IS NOT NULL
    AND NOT EXISTS (
        SELECT 1 FROM "procedure_joint_concedent" "pjc"
        WHERE "pjc"."procedureId" = "p"."id"
        AND "pjc"."organizationId" = "p"."jointConcedentOrganizationId"
    );

    SELECT count(*) INTO "missingConcessionCount"
    FROM "concession" "c"
    WHERE "c"."jointConcedentOrganizationId" IS NOT NULL
    AND NOT EXISTS (
        SELECT 1 FROM "concession_joint_concedent" "cjc"
        WHERE "cjc"."concessionId" = "c"."id"
        AND "cjc"."organizationId" = "c"."jointConcedentOrganizationId"
    );

    IF "missingProcedureCount" > 0 OR "missingConcessionCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % procedure(s) and % concession(s) lack their joint concedent row.',
            "missingProcedureCount", "missingConcessionCount";
    END IF;
END $$;
