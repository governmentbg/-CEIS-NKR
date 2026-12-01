ALTER TABLE "session" DROP CONSTRAINT "session_userId_fkey";
ALTER TABLE "account" DROP CONSTRAINT "account_userId_fkey";
ALTER TABLE "user_identity" DROP CONSTRAINT "user_identity_userId_fkey";

ALTER TABLE "user"
  ALTER COLUMN "id" TYPE UUID USING "id"::uuid;

ALTER TABLE "session"
  ALTER COLUMN "id" TYPE UUID USING "id"::uuid,
  ALTER COLUMN "userId" TYPE UUID USING "userId"::uuid;

ALTER TABLE "account"
  ALTER COLUMN "id" TYPE UUID USING "id"::uuid,
  ALTER COLUMN "userId" TYPE UUID USING "userId"::uuid;

ALTER TABLE "verification"
  ALTER COLUMN "id" TYPE UUID USING "id"::uuid;

ALTER TABLE "user_identity"
  ALTER COLUMN "id" TYPE UUID USING "id"::uuid,
  ALTER COLUMN "userId" TYPE UUID USING "userId"::uuid;

ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_identity" ADD CONSTRAINT "user_identity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
