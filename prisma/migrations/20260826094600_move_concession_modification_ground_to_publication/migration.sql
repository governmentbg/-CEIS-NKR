-- Moves the amendment's legal ground from the concession onto the notice that
-- announces it. Apply-back deletes the amendment row and moves its publication
-- onto the original, so the ground only survives a concession's amendment
-- history on the publication row. See
-- docs/adr/0013-concession-amendment-publication-forms.md.
--
-- The ADD is ordered ahead of the DROP so the backfill below can carry existing
-- values across; the statements are Prisma's, only their order is ours.

-- AlterTable
ALTER TABLE "concession_publication" ADD COLUMN     "modificationGround" "ConcessionModificationGround";

-- Data migration: carry each amendment's stored ground onto the amendment
-- notice it was chosen for. The two were always written in one transaction, so
-- an amendment holding a ground has exactly one amendment notice to receive it.
UPDATE "concession_publication" AS cp
SET "modificationGround" = c."amendmentModificationGround"
FROM "concession" AS c
WHERE cp."concessionId" = c."id"
  AND cp."kind" = 'AMENDMENT_NOTICE'
  AND c."amendmentModificationGround" IS NOT NULL;

-- The ground is about to become unrecoverable, so refuse to drop it while a row
-- still holds one that nothing carried across rather than lose it silently.
DO $$
DECLARE
    stranded integer;
BEGIN
    SELECT count(*) INTO stranded
    FROM "concession" c
    WHERE c."amendmentModificationGround" IS NOT NULL
      AND NOT EXISTS (
          SELECT 1
          FROM "concession_publication" cp
          WHERE cp."concessionId" = c."id"
            AND cp."kind" = 'AMENDMENT_NOTICE'
      );

    IF stranded > 0 THEN
        RAISE EXCEPTION
            'Cannot move the concession modification ground: % concession row(s) hold a ground with no amendment notice to carry it',
            stranded;
    END IF;
END $$;

-- Hand-written in 20260825134253 because Prisma cannot express a CHECK, so it
-- is dropped by hand here. Postgres would drop it with the column anyway; saying
-- so makes the migration readable on its own.
ALTER TABLE "concession" DROP CONSTRAINT IF EXISTS "concession_amendment_modification_ground_check";

-- AlterTable
ALTER TABLE "concession" DROP COLUMN "amendmentModificationGround";

-- The half of the old CHECK a single table can still see. That the concession is
-- ЗК above the European threshold, and that the ground agrees with the form key
-- it routed to, is asserted by ConcessionPublication.create — which, unlike a
-- CHECK, can reject a ground that contradicts its own form key.
ALTER TABLE "concession_publication" ADD CONSTRAINT "concession_publication_modification_ground_check" CHECK (
    "modificationGround" IS NULL
    OR "kind" = 'AMENDMENT_NOTICE'
);
