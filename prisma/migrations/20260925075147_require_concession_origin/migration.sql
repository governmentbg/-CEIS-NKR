/*
  Warnings:

  - Made the column `origin` on table `concession` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "concession" ALTER COLUMN "origin" SET NOT NULL;

-- Restates the origin invariant over the persisted origin. A ЗК concession may
-- now be procedure-born or created directly under Приложение № 4 към чл. 26
-- ЗК, so `law` no longer decides where it came from; only a procedure-born
-- original carries a procedureId, and an amendment still carries none. The
-- threshold half stays: it is non-null exactly for ЗК, whatever the origin.
-- Prisma cannot express a CHECK in the schema.
-- See docs/adr/0023-zk-annex4-exception-concessions.md.
ALTER TABLE "concession" DROP CONSTRAINT "concession_law_origin_check";

ALTER TABLE "concession" ADD CONSTRAINT "concession_law_origin_check" CHECK (
    ("origin" = 'SPECIAL_LAW') = ("law" <> 'ZK')
    AND ("law" = 'ZK') = ("isAboveEuropeanThreshold" IS NOT NULL)
    AND CASE WHEN "amendmentOfConcessionId" IS NULL
             THEN ("origin" = 'PROCEDURE') = ("procedureId" IS NOT NULL)
             ELSE "procedureId" IS NULL
        END
);

-- The subject of a concession created under Приложение № 4 is chosen in its
-- basic data after creation, so it may be missing — but only on a draft: the
-- Lot ID encodes it and nothing leaves DRAFT without one.
ALTER TABLE "concession" ADD CONSTRAINT "concession_subject_type_check" CHECK (
    "concessionSubjectType" IS NOT NULL OR "status" = 'DRAFT'
);

-- One award notice per form key per concession, rather than one per
-- concession: a concession under Приложение № 4 above the threshold opens with
-- two award rows, its internal Формуляр and its TED notice. Prisma cannot
-- express a WHERE-filtered unique in the schema.
DROP INDEX "concession_publication_award_notice_key";

CREATE UNIQUE INDEX "concession_publication_award_notice_key"
    ON "concession_publication" ("concessionId", "formKey")
    WHERE "kind" = 'AWARD_NOTICE';
