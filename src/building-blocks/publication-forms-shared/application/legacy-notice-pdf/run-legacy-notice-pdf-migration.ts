import "server-only";

import { executeInTransaction } from "../../../infrastructure/database";
import { logger } from "../../../infrastructure/logging";
import { legacyMigrationRepository } from "../../infrastructure/legacy-notice-pdf-repository";
import {
    generateLegacyNoticePdfs,
    type LegacyCorrigenda,
} from "./generate-legacy-notice-pdfs";

const reportScript = "legacy-notice-pdfs";

// The cutover step of ADR migration-0010: runs as the migration's system actor
// and appends its outcome to `legacy_migration.report`. Returns the number of
// forms that failed.
export async function runLegacyNoticePdfMigration(
    corrigenda: LegacyCorrigenda,
): Promise<number> {
    const actorUserId = await legacyMigrationRepository.findActorId();
    const run = await generateLegacyNoticePdfs({
        actorUserId,
        corrigenda,
    });

    await executeInTransaction(() =>
        legacyMigrationRepository.appendReport(reportScript, run.reportRows),
    );

    logger.info("legacy-notice-pdfs.completed", {
        ...Object.fromEntries(
            run.reportRows
                .filter((row) => row.count !== null)
                .map((row) => [row.section, row.count]),
        ),
        failed: run.failedFormCount,
    });

    return run.failedFormCount;
}
