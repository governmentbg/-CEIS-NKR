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
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";
import type { UpdateOpeningDecisionApprovalActDataInput } from "./update-opening-decision-approval-act-data.validation";

export async function updateOpeningDecisionApprovalActDataUseCase(
    openingDecision: OpeningDecision,
    input: UpdateOpeningDecisionApprovalActDataInput,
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

    const updateResult = openingDecision.updateApprovalActData({
        approvalActAuthority: input.approvalActAuthority,
        approvalActNumber: input.approvalActNumber,
        approvalActDate: input.approvalActDate,
        signatoryName: input.signatoryName,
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
