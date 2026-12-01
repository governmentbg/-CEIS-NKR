CREATE TYPE "ActivationStatus" AS ENUM ('ACTIVE', 'BLOCKED');

CREATE TABLE "user_profile" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "firstName" VARCHAR(25),
  "lastName" VARCHAR(25),
  "activationStatus" "ActivationStatus" NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL,
  "createdByUserId" UUID NOT NULL,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "updatedByUserId" UUID NOT NULL,

  CONSTRAINT "user_profile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "user_profile_userId_key" ON "user_profile"("userId");

ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
