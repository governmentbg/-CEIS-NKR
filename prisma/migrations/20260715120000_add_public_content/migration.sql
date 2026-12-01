-- CreateEnum
CREATE TYPE "PublicContentItemType" AS ENUM(
    'external_link',
    'internal_folder_link',
    'internal_file_link',
    'page'
);

-- CreateTable
CREATE TABLE "content_page" (
    "id" UUID NOT NULL,
    "htmlContent" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,
    CONSTRAINT "content_page_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public_content_item" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" "PublicContentItemType" NOT NULL,
    "isPublic" BOOLEAN NOT NULL,
    "externalUrl" TEXT,
    "folderId" UUID,
    "fileEntryId" UUID,
    "pageId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,
    CONSTRAINT "public_content_item_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "public_content_item"
ADD CONSTRAINT "public_content_item_type_target_check" CHECK (
    (
        "type" = 'external_link'
        AND "externalUrl" IS NOT NULL
        AND "folderId" IS NULL
        AND "fileEntryId" IS NULL
        AND "pageId" IS NULL
    )
    OR (
        "type" = 'internal_folder_link'
        AND "externalUrl" IS NULL
        AND "folderId" IS NOT NULL
        AND "fileEntryId" IS NULL
        AND "pageId" IS NULL
    )
    OR (
        "type" = 'internal_file_link'
        AND "externalUrl" IS NULL
        AND "folderId" IS NULL
        AND "fileEntryId" IS NOT NULL
        AND "pageId" IS NULL
    )
    OR (
        "type" = 'page'
        AND "externalUrl" IS NULL
        AND "folderId" IS NULL
        AND "fileEntryId" IS NULL
        AND "pageId" IS NOT NULL
    )
);

-- CreateIndex
CREATE UNIQUE INDEX "public_content_item_pageId_key" ON "public_content_item" ("pageId");

-- CreateIndex
CREATE INDEX "public_content_item_folderId_idx" ON "public_content_item" ("folderId");

-- CreateIndex
CREATE INDEX "public_content_item_fileEntryId_idx" ON "public_content_item" ("fileEntryId");

-- AddForeignKey
ALTER TABLE "public_content_item"
ADD CONSTRAINT "public_content_item_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "folder" ("id") ON DELETE RESTRICT ON
UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public_content_item"
ADD CONSTRAINT "public_content_item_fileEntryId_fkey" FOREIGN KEY ("fileEntryId") REFERENCES "file" ("id") ON DELETE RESTRICT ON
UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public_content_item"
ADD CONSTRAINT "public_content_item_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "content_page" ("id") ON DELETE RESTRICT ON
UPDATE CASCADE;
