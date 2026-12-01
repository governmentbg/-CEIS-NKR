-- CreateEnum
CREATE TYPE "FolderType" AS ENUM ('system', 'dynamic');

-- AlterTable
ALTER TABLE "procedure" ALTER COLUMN "constructionSubTypes" DROP DEFAULT,
ALTER COLUMN "servicesSubTypes" DROP DEFAULT,
ALTER COLUMN "cpvAdditional" DROP DEFAULT;

-- CreateTable
CREATE TABLE "folder" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "parentFolderId" UUID,
    "type" "FolderType" NOT NULL,
    "isPublic" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "folder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "file" (
    "id" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "parentFolderId" UUID NOT NULL,
    "isPublic" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "file_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concedent_root_folders" (
    "id" UUID NOT NULL,
    "concedentOrganizationId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concedent_root_folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concedent_root_folder_entry" (
    "id" UUID NOT NULL,
    "concedentRootFoldersId" UUID NOT NULL,
    "folderId" UUID NOT NULL,

    CONSTRAINT "concedent_root_folder_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "folder_access" (
    "id" UUID NOT NULL,
    "folderId" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "accessGivenBy" UUID,
    "accessGivenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "folder_access_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "folder_parentFolderId_idx" ON "folder"("parentFolderId");

-- CreateIndex
CREATE UNIQUE INDEX "file_documentId_key" ON "file"("documentId");

-- CreateIndex
CREATE INDEX "file_parentFolderId_idx" ON "file"("parentFolderId");

-- CreateIndex
CREATE UNIQUE INDEX "concedent_root_folders_concedentOrganizationId_key" ON "concedent_root_folders"("concedentOrganizationId");

-- CreateIndex
CREATE INDEX "concedent_root_folder_entry_concedentRootFoldersId_idx" ON "concedent_root_folder_entry"("concedentRootFoldersId");

-- CreateIndex
CREATE UNIQUE INDEX "concedent_root_folder_entry_concedentRootFoldersId_folderId_key" ON "concedent_root_folder_entry"("concedentRootFoldersId", "folderId");

-- CreateIndex
CREATE INDEX "folder_access_folderId_idx" ON "folder_access"("folderId");

-- CreateIndex
CREATE INDEX "folder_access_organizationId_idx" ON "folder_access"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "folder_access_folderId_organizationId_key" ON "folder_access"("folderId", "organizationId");

-- AddForeignKey
ALTER TABLE "folder" ADD CONSTRAINT "folder_parentFolderId_fkey" FOREIGN KEY ("parentFolderId") REFERENCES "folder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file" ADD CONSTRAINT "file_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file" ADD CONSTRAINT "file_parentFolderId_fkey" FOREIGN KEY ("parentFolderId") REFERENCES "folder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concedent_root_folders" ADD CONSTRAINT "concedent_root_folders_concedentOrganizationId_fkey" FOREIGN KEY ("concedentOrganizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concedent_root_folder_entry" ADD CONSTRAINT "concedent_root_folder_entry_concedentRootFoldersId_fkey" FOREIGN KEY ("concedentRootFoldersId") REFERENCES "concedent_root_folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concedent_root_folder_entry" ADD CONSTRAINT "concedent_root_folder_entry_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "folder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_access" ADD CONSTRAINT "folder_access_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "folder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_access" ADD CONSTRAINT "folder_access_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
