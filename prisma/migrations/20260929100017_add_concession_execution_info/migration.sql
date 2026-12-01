-- CreateTable
CREATE TABLE "concession_execution_info" (
    "id" UUID NOT NULL,
    "concessionId" UUID NOT NULL,
    "publicationFormId" UUID NOT NULL,
    "formKey" TEXT NOT NULL,
    "reportingYear" INTEGER NOT NULL,
    "status" "PublicationFormStatus" NOT NULL DEFAULT 'draft',
    "publishedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_execution_info_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "concession_execution_info_publicationFormId_key" ON "concession_execution_info"("publicationFormId");

-- CreateIndex
CREATE INDEX "concession_execution_info_concessionId_reportingYear_idx" ON "concession_execution_info"("concessionId", "reportingYear");

-- AddForeignKey
ALTER TABLE "concession_execution_info" ADD CONSTRAINT "concession_execution_info_concessionId_fkey" FOREIGN KEY ("concessionId") REFERENCES "concession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Ties the publication date to the terminal status in both directions, as
-- concession_deleted_at_check does for the soft delete. Prisma cannot express
-- a CHECK, so this is written by hand.
ALTER TABLE "concession_execution_info" ADD CONSTRAINT "concession_execution_info_published_at_check"
    CHECK (("status" = 'published') = ("publishedAt" IS NOT NULL));
