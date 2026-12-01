-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ComplaintLegalBasis" ADD VALUE 'ART_156_PARA_1_ZK';
ALTER TYPE "ComplaintLegalBasis" ADD VALUE 'ART_156_PARA_3_ZK';
ALTER TYPE "ComplaintLegalBasis" ADD VALUE 'ART_178_PARA_1_ZK';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ComplaintSubject" ADD VALUE 'CPC_DECISION_ON_MERITS';
ALTER TYPE "ComplaintSubject" ADD VALUE 'CPC_RULING';
