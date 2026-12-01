ALTER TABLE "person_identity" RENAME TO "user_identity";

ALTER INDEX "person_identity_pkey" RENAME TO "user_identity_pkey";
ALTER INDEX "person_identity_userId_key" RENAME TO "user_identity_userId_key";
ALTER INDEX "person_identity_uniqueIdentificationNumberHash_key" RENAME TO "user_identity_uniqueIdentificationNumberHash_key";

ALTER TABLE "user_identity" RENAME CONSTRAINT "person_identity_userId_fkey" TO "user_identity_userId_fkey";
