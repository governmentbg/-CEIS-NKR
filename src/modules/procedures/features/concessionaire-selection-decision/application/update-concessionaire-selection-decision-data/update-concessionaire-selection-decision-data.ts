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
import type {
    ConcessionaireSelectionDecision,
    ConcessionaireSelectionDecisionDataInput,
} from "../../domain/concessionaire-selection-decision";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";
import type { UpdateConcessionaireSelectionDecisionDataInput } from "./update-concessionaire-selection-decision-data.validation";

export async function updateConcessionaireSelectionDecisionDataUseCase(
    decision: ConcessionaireSelectionDecision,
    input: UpdateConcessionaireSelectionDecisionDataInput,
): Promise<Result<{ concedentOrganizationId: string; procedureId: string }>> {
    const procedure = await getProcedure(decision.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const openResult = procedure.ensureOpen();
    if (!openResult.isSuccess) {
        return openResult;
    }

    const updateResult = decision.updateData(toDataInput(input));
    if (!updateResult.isSuccess) {
        return updateResult;
    }

    await executeInTransaction(async () => {
        await concessionaireSelectionDecisionRepository.update(decision);
    });

    return success({
        concedentOrganizationId: procedure.concedentOrganizationId,
        procedureId: procedure.id,
    });
}

function toDataInput(
    input: UpdateConcessionaireSelectionDecisionDataInput,
): ConcessionaireSelectionDecisionDataInput {
    const common = {
        additionalLegalBasis: input.additionalLegalBasis,
        otherFactualCircumstances: input.otherFactualCircumstances,
        awardedParticipant: input.awardedParticipant,
        technicalFunctionalRequirements: input.technicalFunctionalRequirements,
        concessionValue: input.concessionValue,
        otherFinancialEconomicRequirements:
            input.otherFinancialEconomicRequirements,
        legalRequirements: input.legalRequirements,
        contractSigningSubject: input.contractSigningSubject,
        contractSigningTermDays: input.contractSigningTermDays,
        additionalDispositiveItems: input.additionalDispositiveItems,
        motives: input.motives,
        signatoryName: input.signatoryName,
    };

    if ("commissionProtocolNumber" in input) {
        return {
            ...common,
            commissionProtocolNumber: input.commissionProtocolNumber,
            commissionProtocolDate: input.commissionProtocolDate,
            commissionAppointmentAct: input.commissionAppointmentAct,
        };
    }

    return {
        ...common,
        secondRankAwardReason: input.secondRankAwardReason,
        improvementConditionRequired: input.improvementConditionRequired,
        improvementConditions: input.improvementConditions,
    };
}
