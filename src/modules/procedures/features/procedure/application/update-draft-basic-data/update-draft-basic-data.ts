import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
// The publication feature depends on this one, so this back-edge closes no
// cycle only because this use case is not exported from the feature's index:
// its one caller, the basic-data action beside it, imports it by file path.
import {
    isProcedureSubjectLockedByOpeningNotice,
    syncPublicationForm,
} from "../../../procedure-publication";
import type { ConcessionSubjectType } from "../../domain/concession-subject-type";
import type { Procedure } from "../../domain/procedure";
import type { ProcedureType } from "../../domain/procedure-type";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import type { UpdateDraftBasicDataInput } from "./update-draft-basic-data.validation";

// Saves a draft's basic data and re-syncs its publication form in one
// transaction. The subject lock is decided on the locked row, which the notice
// create takes too, so a save racing that create either sees the notice or
// commits before the create decides its form
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
export async function updateDraftBasicDataUseCase(
    procedure: Procedure,
    input: UpdateDraftBasicDataInput,
): Promise<Result> {
    return executeInTransactionForResult(async () => {
        const lockedProcedure = await procedureRepository.findByIdForUpdate(
            procedure.id,
        );
        if (!lockedProcedure) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
        }

        const expectedStatus = lockedProcedure.status;
        const isSubjectLocked =
            await isProcedureSubjectLockedByOpeningNotice(lockedProcedure);

        const updateResult = lockedProcedure.updateDraftBasicData(
            {
                concessionName: input.concessionName,
                concedentName: input.concedentName,
                jointConcedentNames: input.jointConcedentNames,
                concessionSubjectType: input.concessionSubjectType as
                    | ConcessionSubjectType
                    | null
                    | undefined,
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
                procedureType: input.procedureType as
                    | ProcedureType
                    | null
                    | undefined,
                submissionDeadline: input.submissionDeadline,
                awardCriteria: input.awardCriteria,
                euFunded: input.euFunded,
                euProjectInfo: input.euProjectInfo,
            },
            { isSubjectLocked },
        );
        if (!updateResult.isSuccess) {
            return updateResult;
        }

        const updated = await procedureRepository.updateIfUnchanged(
            lockedProcedure,
            { status: expectedStatus },
        );
        if (!updated) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notInDraftStatus,
            });
        }

        await syncPublicationForm(lockedProcedure);

        return success();
    });
}
