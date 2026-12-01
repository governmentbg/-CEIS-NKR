-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "additionalCpvCodes" TEXT[],
ADD COLUMN     "awardDecisionDate" DATE,
ADD COLUMN     "awardDecisionNumber" TEXT,
ADD COLUMN     "concessionPaymentsEur" DECIMAL(15,2),
ADD COLUMN     "economicActivities" JSONB,
ADD COLUMN     "estimatedValueEur" DECIMAL(15,2),
ADD COLUMN     "euFundedProject" BOOLEAN,
ADD COLUMN     "euProjectInformation" TEXT,
ADD COLUMN     "investmentProgramAmountEur" DECIMAL(15,2),
ADD COLUMN     "mainCpvCode" TEXT,
ADD COLUMN     "minimumConcessionRemunerationEur" DECIMAL(15,2),
ADD COLUMN     "placesOfPerformance" JSONB,
ADD COLUMN     "services" JSONB,
ADD COLUMN     "worksVolume" TEXT;

-- The three object-location columns become the first row of
-- `placesOfPerformance`, which replaces them (the next migration drops them).
-- A place row states all three, so a concession that holds only some of them
-- cannot be carried: raise rather than publish a site with a missing NUTS code
-- or settlement.
DO $$
DECLARE
    partial_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO partial_count
    FROM "concession"
    WHERE num_nulls("objectSettlement", "objectMunicipality", "objectNutsCode") NOT IN (0, 3);

    IF partial_count > 0 THEN
        RAISE EXCEPTION
            '% concession row(s) hold an incomplete object location and cannot be carried into placesOfPerformance. Complete or clear objectSettlement, objectMunicipality and objectNutsCode on those rows first.',
            partial_count;
    END IF;
END $$;

UPDATE "concession"
SET "placesOfPerformance" = jsonb_build_array(
        jsonb_build_object(
            'settlement', "objectSettlement",
            'municipality', "objectMunicipality",
            'nutsCode', "objectNutsCode"
        )
    )
WHERE "objectSettlement" IS NOT NULL
  AND "objectMunicipality" IS NOT NULL
  AND "objectNutsCode" IS NOT NULL;

DO $$
DECLARE
    uncarried_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO uncarried_count
    FROM "concession"
    WHERE "objectSettlement" IS NOT NULL
      AND "placesOfPerformance" IS NULL;

    IF uncarried_count > 0 THEN
        RAISE EXCEPTION
            '% concession row(s) still hold an object location that was not carried into placesOfPerformance.',
            uncarried_count;
    END IF;
END $$;
