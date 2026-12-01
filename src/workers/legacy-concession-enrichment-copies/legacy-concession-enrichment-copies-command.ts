import { prisma } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import { findLegacyMigrationActorId } from "@/building-blocks/publication-forms-shared";
import { createConcessionEnrichmentWorkingCopies } from "@/modules/concessions";

// The one-off cutover command of ADR migration-0005, run after the migration
// scripts and safe to rerun: it creates the enrichment working copy of every
// open migrated ЗПБ or ЗВ concession awaiting enrichment that has none yet.
//
// Temporary migration code. Once the production migration has completed and
// every such concession has its working copy, delete:
// - this folder and the `legacy-migration:enrichment-copies` script in
//   package.json;
// - the concessions module's `createConcessionEnrichmentWorkingCopies`
//   (application folder, export) and
//   `concessionReadOnlyRepository.findIdsAwaitingEnrichmentWorkingCopy`;
// - `findLegacyMigrationActorId` from the publication-forms building block,
//   unless the legacy notice PDF command still uses it;
// - the concessions module's `createConcessionEnrichmentWorkingCopy`
//   (application folder);
// - their tests: create-concession-enrichment-working-copies.test.ts and
//   create-concession-enrichment-working-copy.integration.test.ts.
async function main(): Promise<number> {
    const actorUserId = await findLegacyMigrationActorId();
    const run = await createConcessionEnrichmentWorkingCopies({ actorUserId });

    logger.info("legacy-concession-enrichment-copies.completed", {
        created: run.createdCount,
        failed: run.failedConcessionIds.length,
    });

    return run.failedConcessionIds.length > 0 ? 1 : 0;
}

main()
    .then(async (exitCode) => {
        await prisma.$disconnect();
        process.exit(exitCode);
    })
    .catch(async (error: unknown) => {
        logger.error(
            error,
            "The legacy concession enrichment copies command failed.",
        );
        await prisma.$disconnect();
        process.exit(1);
    });
