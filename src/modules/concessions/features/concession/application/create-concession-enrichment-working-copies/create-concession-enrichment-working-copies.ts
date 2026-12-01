import "server-only";

import { applicationLogActorContext } from "@/building-blocks/application-log";
import { auditActorContext } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import { createConcessionEnrichmentWorkingCopy } from "../create-concession-enrichment-working-copy/create-concession-enrichment-working-copy";

export interface CreateConcessionEnrichmentWorkingCopiesInput {
    readonly actorUserId: string;
}

export interface ConcessionEnrichmentWorkingCopiesRun {
    readonly createdCount: number;
    readonly failedConcessionIds: readonly string[];
}

// The one-off cutover step of ADR migration-0005: every open migrated ЗПБ or ЗВ
// concession awaiting enrichment gets its working copy and the corrigendum of
// its Формуляр, through the same use cases an amendment uses, so that the
// corrigendum logic is not duplicated in SQL. Each concession is isolated: one
// that fails leaves nothing behind and the run goes on. A concession that
// already has its copy is not selected again, so the run is safe to repeat.
export function createConcessionEnrichmentWorkingCopies({
    actorUserId,
}: CreateConcessionEnrichmentWorkingCopiesInput): Promise<ConcessionEnrichmentWorkingCopiesRun> {
    return auditActorContext.runWithUserId(actorUserId, () =>
        applicationLogActorContext.runWithActor(
            { userId: actorUserId, ipAddress: null },
            createForAllConcessions,
        ),
    );
}

async function createForAllConcessions(): Promise<ConcessionEnrichmentWorkingCopiesRun> {
    const concessionIds =
        await concessionReadOnlyRepository.findIdsAwaitingEnrichmentWorkingCopy();
    const failedConcessionIds: string[] = [];

    for (const concessionId of concessionIds) {
        try {
            const result =
                await createConcessionEnrichmentWorkingCopy(concessionId);

            if (!result.isSuccess) {
                failedConcessionIds.push(concessionId);
                logger.warn("legacy-concession-enrichment-copies.refused", {
                    concessionId,
                    messageKeyword: result.error.messageKeyword,
                });
            }
        } catch (error) {
            failedConcessionIds.push(concessionId);
            logger.error(error, "legacy-concession-enrichment-copies.failed", {
                concessionId,
            });
        }
    }

    return {
        createdCount: concessionIds.length - failedConcessionIds.length,
        failedConcessionIds,
    };
}
