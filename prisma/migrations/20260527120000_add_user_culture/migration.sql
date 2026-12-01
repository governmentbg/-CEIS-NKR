CREATE TYPE "CultureType" AS ENUM ('en', 'bg');

ALTER TABLE "user"
  ADD COLUMN "culture" "CultureType" NOT NULL DEFAULT 'bg';
