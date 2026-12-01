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
import type { TerminationDecision } from "../../domain/termination-decision";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";
import type { UpdateTerminationDecisionApprovalActDataInput } from "./update-termination-decision-approval-act-data.validation";

export async function updateTerminationDecisionApprovalActDataUseCase(
    terminationDecision: TerminationDecision,
    input: UpdateTerminationDecisionApprovalActDataInput,
): Promise<Result<{ concedentOrganizationId: string; procedureId: string }>> {
    const procedure = await getProcedure(terminationDecision.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const terminableResult = procedure.ensureTerminable();
    if (!terminableResult.isSuccess) {
        return terminableResult;
    }

    const updateResult = terminationDecision.updateApprovalActData({
        approvalActAuthority: input.approvalActAuthority,
        approvalActNumber: input.approvalActNumber,
        approvalActDate: input.approvalActDate,
        signatoryName: input.signatoryName,
    });

    if (!updateResult.isSuccess) {
        return updateResult;
    }

    await executeInTransaction(async () => {
        await terminationDecisionRepository.update(terminationDecision);
    });

    return success({
        concedentOrganizationId: procedure.concedentOrganizationId,
        procedureId: procedure.id,
    });
}
