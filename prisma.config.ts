import { loadEnvConfig } from "@next/env";
import { defineConfig } from "prisma/config";

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

// `prisma generate` loads this config before anything else and does not open
// a database connection, so a syntactically valid placeholder is enough when
// DATABASE_URL isn't set in the environment (e.g. the CI build job, which
// only provides NODE_ENV). The real value is supplied at runtime.
export default defineConfig({
    schema: "prisma",
    migrations: {
        path: "prisma/migrations",
        seed: "tsx --tsconfig tsconfig.scripts.json prisma/seed.ts",
    },
    datasource: {
        url:
            process.env.DATABASE_URL ??
            "postgresql://placeholder:placeholder@localhost:5432/placeholder?schema=public",
    },
});
