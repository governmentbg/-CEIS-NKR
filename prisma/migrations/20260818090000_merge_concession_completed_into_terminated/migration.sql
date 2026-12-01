-- AlterEnum
BEGIN;
CREATE TYPE "ConcessionStatus_new" AS ENUM ('DRAFT', 'PENDING_PUBLICATION', 'OPEN', 'TERMINATED');
ALTER TABLE "public"."concession" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "concession" ALTER COLUMN "status" TYPE "ConcessionStatus_new" USING ("status"::text::"ConcessionStatus_new");
ALTER TYPE "ConcessionStatus" RENAME TO "ConcessionStatus_old";
ALTER TYPE "ConcessionStatus_new" RENAME TO "ConcessionStatus";
DROP TYPE "public"."ConcessionStatus_old";
ALTER TABLE "concession" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
COMMIT;
