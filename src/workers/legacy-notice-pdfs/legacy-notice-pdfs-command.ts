import { prisma } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import { runLegacyNoticePdfMigration } from "@/building-blocks/publication-forms-shared";
import {
    attachLegacyCorrigendumNoticeDocument,
    findCorrigendumNoticeReferences,
} from "@/modules/procedures";

// The one-off cutover command of ADR migration-0010, safe to rerun: it touches
// only migrated forms without a PDF and queues nothing, so it needs no worker.
//
// Temporary migration code. Once the production migration has completed and
// every migrated published form with a legacy notice XML has its PDF, delete:
// - this folder and the `legacy-migration:pdfs` script in package.json;
// - src/building-blocks/publication-forms-shared/application/legacy-notice-pdf/
//   and its `runLegacyNoticePdfMigration` export from the building block index;
// - src/building-blocks/publication-forms-shared/infrastructure/legacy-notice-pdf-repository.ts;
// - the procedures module's `findCorrigendumNoticeReferences` (application
//   folder, repository method, exports) and
//   `attachLegacyCorrigendumNoticeDocument` (application folder, exports);
// - their tests: legacy-notice-*.test.ts and choose-legacy-notice-layout.test.ts,
//   generate-legacy-notice-pdfs.integration.test.ts,
//   find-corrigendum-notice-references.integration.test.ts,
//   attach-legacy-corrigendum-notice-document.integration.test.ts, and
//   `stampMigratedPublishedNotice` in publication-form-testing-repository.ts.
async function main(): Promise<number> {
    const failedFormCount = await runLegacyNoticePdfMigration({
        findReferences: findCorrigendumNoticeReferences,
        attachCorrectionNotice: attachLegacyCorrigendumNoticeDocument,
    });

    return failedFormCount > 0 ? 1 : 0;
}

main()
    .then(async (exitCode) => {
        await prisma.$disconnect();
        process.exit(exitCode);
    })
    .catch(async (error: unknown) => {
        logger.error(error, "The legacy notice PDF command failed.");
        await prisma.$disconnect();
        process.exit(1);
    });
