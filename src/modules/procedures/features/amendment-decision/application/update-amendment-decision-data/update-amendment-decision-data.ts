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
import type { AmendmentDecision } from "../../domain/amendment-decision";
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";
import type { UpdateAmendmentDecisionDataInput } from "./update-amendment-decision-data.validation";

export async function updateAmendmentDecisionDataUseCase(
    amendmentDecision: AmendmentDecision,
    input: UpdateAmendmentDecisionDataInput,
): Promise<Result<{ concedentOrganizationId: string; procedureId: string }>> {
    const procedure = await getProcedure(amendmentDecision.procedureId);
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

    const updateResult = amendmentDecision.updateData({
        legalBasisCorrection: input.legalBasisCorrection,
        additionalLegalBasis: input.additionalLegalBasis,
        factualCircumstances: input.factualCircumstances,
        hasDocumentationChanges: input.hasDocumentationChanges,
        documentationChanges: input.documentationChanges,
        additionalDispositiveItems: input.additionalDispositiveItems,
        signatoryName: input.signatoryName,
    });
    if (!updateResult.isSuccess) {
        return updateResult;
    }

    await executeInTransaction(async () => {
        await amendmentDecisionRepository.update(amendmentDecision);
    });

    return success({
        concedentOrganizationId: procedure.concedentOrganizationId,
        procedureId: procedure.id,
    });
}
