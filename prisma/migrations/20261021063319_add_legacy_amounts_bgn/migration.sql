-- CreateEnum
CREATE TYPE "LegacyNoticeCurrency" AS ENUM ('BGN', 'EUR');

-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "concessionPaymentsBgn" DECIMAL(15,2),
ADD COLUMN     "contractValueBgn" DECIMAL(15,2),
ADD COLUMN     "estimatedValueBgn" DECIMAL(15,2),
ADD COLUMN     "investmentProgramAmountBgn" DECIMAL(15,2),
ADD COLUMN     "minimumConcessionRemunerationBgn" DECIMAL(15,2);

-- AlterTable
ALTER TABLE "procedure" ADD COLUMN     "estimatedValueBgn" DECIMAL(15,2);

-- AlterTable
ALTER TABLE "publication_form" ADD COLUMN     "legacyNoticeCurrency" "LegacyNoticeCurrency",
ADD COLUMN     "legacyNoticeXml" TEXT;

-- The BGN originals are loaded only by the migration, and only on a closed
-- migrated original: a procedure COMPLETED or TERMINATED, a concession
-- TERMINATED. Both statuses are terminal, so the condition never blocks a
-- status change. See docs/adr/migration/migration-0012-legacy-amounts-bgn-eur.md.
ALTER TABLE "procedure" ADD CONSTRAINT "procedure_estimated_value_bgn_check" CHECK (
    "estimatedValueBgn" IS NULL
    OR ("isMigrated" AND "amendmentOfProcedureId" IS NULL AND "status" IN ('COMPLETED', 'TERMINATED'))
);

ALTER TABLE "concession" ADD CONSTRAINT "concession_bgn_amounts_check" CHECK (
    (
        "estimatedValueBgn" IS NULL
        AND "investmentProgramAmountBgn" IS NULL
        AND "minimumConcessionRemunerationBgn" IS NULL
        AND "concessionPaymentsBgn" IS NULL
        AND "contractValueBgn" IS NULL
    )
    OR ("isMigrated" AND "amendmentOfConcessionId" IS NULL AND "status" = 'TERMINATED')
);

-- A legacy notice XML is meaningless without the currency its amounts are in.
ALTER TABLE "publication_form" ADD CONSTRAINT "publication_form_legacy_notice_currency_check" CHECK (
    ("legacyNoticeXml" IS NULL) = ("legacyNoticeCurrency" IS NULL)
);
