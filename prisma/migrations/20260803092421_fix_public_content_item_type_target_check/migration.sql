-- The `extended_public_content_type_enum` migration added the `reference_page`
-- enum value but left this check constraint unaware of it, so every insert of
-- a reference page violated the constraint. `reference_page` is page-backed
-- like `page`, so it must satisfy the same target-column shape.
ALTER TABLE "public_content_item"
DROP CONSTRAINT "public_content_item_type_target_check";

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
        "type" IN ('page', 'reference_page')
        AND "externalUrl" IS NULL
        AND "folderId" IS NULL
        AND "fileEntryId" IS NULL
        AND "pageId" IS NOT NULL
    )
);
