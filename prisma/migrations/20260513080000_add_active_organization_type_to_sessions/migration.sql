ALTER TABLE "session" ADD COLUMN "activeOrganizationType" "OrganizationType";

UPDATE "session"
SET "activeOrganizationType" = "organization"."organizationType"
FROM "organization"
WHERE "session"."activeOrganizationId" = "organization"."id";
