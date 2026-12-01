-- CreateEnum
CREATE TYPE "ConcessionaireSelectionDecisionKind" AS ENUM ('FIRST_RANKED', 'SECOND_RANKED');

-- CreateEnum
CREATE TYPE "SecondRankAwardReason" AS ENUM ('MISSING_EVIDENCE', 'REFUSED_CONTRACT');

-- AlterEnum
ALTER TYPE "ComplaintSubject" ADD VALUE 'SECOND_RANK_CONCESSIONAIRE_SELECTION_DECISION';

-- DropIndex
DROP INDEX "concessionaire_selection_decision_procedureId_key";

-- AlterTable
ALTER TABLE "concessionaire_selection_decision" ADD COLUMN     "improvementConditionRequired" BOOLEAN,
ADD COLUMN     "improvementConditions" TEXT,
ADD COLUMN     "kind" "ConcessionaireSelectionDecisionKind" NOT NULL DEFAULT 'FIRST_RANKED',
ADD COLUMN     "secondRankAwardReason" "SecondRankAwardReason";

-- CreateIndex
CREATE UNIQUE INDEX "concessionaire_selection_decision_procedureId_kind_key" ON "concessionaire_selection_decision"("procedureId", "kind");
