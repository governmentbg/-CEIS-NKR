import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { getProcedure } from "../../../procedure";
import type { OpeningDecision } from "../../domain/opening-decision";
import type { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";
import type { UpdateOpeningDecisionInitialDataInput } from "./update-opening-decision-initial-data.validation";

export async function updateOpeningDecisionInitialDataUseCase(
    openingDecision: OpeningDecision,
    input: UpdateOpeningDecisionInitialDataInput,
): Promise<Result<{ concedentOrganizationId: string; procedureId: string }>> {
    const procedure = await getProcedure(openingDecision.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const draftStatusResult = procedure.ensureInDraftStatus();
    if (!draftStatusResult.isSuccess) {
        return draftStatusResult;
    }

    const updateResult = openingDecision.updateInitialData({
        announcementType:
            input.announcementType as OpeningDecisionAnnouncementType | null,
        additionalLegalBasis: input.additionalLegalBasis,
        hasEntryConditions: input.hasEntryConditions,
        entryConditions: input.entryConditions,
        additionalOperativeClauses: input.additionalOperativeClauses,
    });

    if (!updateResult.isSuccess) {
        return updateResult;
    }

    await executeInTransaction(async () => {
        await openingDecisionRepository.update(openingDecision);
    });

    return success({
        concedentOrganizationId: procedure.concedentOrganizationId,
        procedureId: procedure.id,
    });
}
