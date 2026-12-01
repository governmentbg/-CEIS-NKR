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
import type { UpdateTerminationDecisionInitialDataInput } from "./update-termination-decision-initial-data.validation";

export async function updateTerminationDecisionInitialDataUseCase(
    terminationDecision: TerminationDecision,
    input: UpdateTerminationDecisionInitialDataInput,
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

    const updateResult = terminationDecision.updateInitialData({
        terminationDecisionType: input.terminationDecisionType,
        terminationLegalBasis: input.terminationLegalBasis,
        additionalLegalBasis: input.additionalLegalBasis,
        factualCircumstances: input.factualCircumstances,
        motives: input.motives,
        additionalDispositiveItems: input.additionalDispositiveItems,
        newProcedureConcessionName: input.newProcedureConcessionName,
        newProcedureOpeningNoticeType: input.newProcedureOpeningNoticeType,
        hasContractEntryConditions: input.hasContractEntryConditions,
        contractEntryConditions: input.contractEntryConditions,
        repeatProcedureConditionType: input.repeatProcedureConditionType,
        openingNoticeChanges: input.openingNoticeChanges,
        documentationChanges: input.documentationChanges,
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
