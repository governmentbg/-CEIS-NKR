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
import type { ConcessionSubjectType } from "../../domain/concession-subject-type";
import type { ProcedureType } from "../../domain/procedure-type";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import type { EnrichMigratedProcedureBasicDataInput } from "./enrich-migrated-procedure-basic-data.validation";

export async function enrichMigratedProcedureBasicDataUseCase(
    input: EnrichMigratedProcedureBasicDataInput,
): Promise<Result> {
    const logEnrichment = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType:
            applicationLogOperationType.migratedProcedureBasicDataEnriched,
    });

    return executeInTransaction(async () => {
        const procedure = await procedureRepository.findByIdForUpdate(
            input.procedureId,
        );
        if (!procedure) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
        }

        const enrichResult = procedure.enrichMigratedBasicData(
            {
                concessionName: input.concessionName,
                concedentName: input.concedentName,
                jointConcedentNames: input.jointConcedentNames,
                concessionSubjectType:
                    input.concessionSubjectType as ConcessionSubjectType | null,
                constructionSubTypes: input.constructionSubTypes,
                servicesSubTypes: input.servicesSubTypes,
                isSectorActivity: input.isSectorActivity,
                isReservedConcession: input.isReservedConcession,
                subjectShortDescription: input.subjectShortDescription,
                cpvMain: input.cpvMain,
                cpvAdditional: input.cpvAdditional,
                businessActivities: input.businessActivities,
                objectSettlement: input.objectSettlement,
                objectMunicipality: input.objectMunicipality,
                objectNutsCode: input.objectNutsCode,
                objectShortDescription: input.objectShortDescription,
                concessionTerritory: input.concessionTerritory,
                hasAccessories: input.hasAccessories,
                accessoriesDescription: input.accessoriesDescription,
                geoLat: input.geoLat,
                geoLng: input.geoLng,
                estimatedValueEur: input.estimatedValueEur,
                maxDurationMonths: input.maxDurationMonths,
                durationCanChangeByOffer: input.durationCanChangeByOffer,
                procedureType: input.procedureType as ProcedureType | null,
                submissionDeadline: input.submissionDeadline,
                awardCriteria: input.awardCriteria,
                euFunded: input.euFunded,
                euProjectInfo: input.euProjectInfo,
            },
            new Date(),
        );
        if (!enrichResult.isSuccess) {
            return enrichResult;
        }

        await procedureRepository.update(procedure);
        await logEnrichment({ procedureId: procedure.id });

        return success();
    });
}
