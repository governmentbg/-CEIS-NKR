-- System folders (FolderType.system) are always visible; backfill any that
-- were previously created as non-public so the data matches that invariant.
UPDATE "folder"
SET "isPublic" = true
WHERE "type" = 'system' AND "isPublic" = false;
