import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { concessionRepository } from "../../infrastructure/concession-repository";
import type { EnrichMigratedSpecialLawConcessionBasicDataInput } from "./enrich-migrated-special-law-concession-basic-data.validation";

export async function enrichMigratedSpecialLawConcessionBasicDataUseCase(
    input: EnrichMigratedSpecialLawConcessionBasicDataInput,
): Promise<Result> {
    const logEnrichment = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType:
            applicationLogOperationType.migratedConcessionBasicDataEnriched,
    });

    return executeInTransaction(async () => {
        const concession = await concessionRepository.findByIdForUpdate(
            input.concessionId,
        );
        if (!concession) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const enrichResult = concession.enrichMigratedSpecialLawBasicData(
            {
                concessionName: input.concessionName,
                concedentName: input.concedentName,
                geoLat: input.geoLat,
                geoLng: input.geoLng,
            },
            new Date(),
        );
        if (!enrichResult.isSuccess) {
            return enrichResult;
        }

        await concessionRepository.update(concession);
        await logEnrichment({ concessionId: concession.id });

        return success();
    });
}
