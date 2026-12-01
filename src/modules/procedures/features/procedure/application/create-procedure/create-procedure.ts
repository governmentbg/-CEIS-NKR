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
import {
    areConcedentContactDetailsValid,
    getActiveConcedentOrganizationsForJointSelection,
    getConcedentOrganizationNameAndType,
} from "@/modules/core/contract";
import { OpeningDecision } from "../../../opening-decision/domain/opening-decision";
import { openingDecisionRepository } from "../../../opening-decision/infrastructure/opening-decision-repository";
import { Procedure } from "../../domain/procedure";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import type { CreateProcedureInput } from "./create-procedure.validation";

export async function createProcedureUseCase(
    input: CreateProcedureInput & { concedentOrganizationId: string },
): Promise<Result<{ procedureId: string }>> {
    const { jointConcedentOrganizationIds } = input;
    // The eligible set is read from the same core contract service the picker
    // renders from, so a blocked organization, a non-concedent one, or the
    // conducting concedent itself cannot be smuggled in past the picker.
    const [contactDetailsValid, concedent, jointConcedentOptions] =
        await Promise.all([
            areConcedentContactDetailsValid(input.concedentOrganizationId),
            getConcedentOrganizationNameAndType(input.concedentOrganizationId),
            jointConcedentOrganizationIds.length === 0
                ? []
                : getActiveConcedentOrganizationsForJointSelection({
                      excludeOrganizationId: input.concedentOrganizationId,
                  }),
        ]);

    if (!contactDetailsValid || concedent === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.myProcedures.create.profileRequired.description,
        });
    }

    const eligibleOptionsById = new Map(
        jointConcedentOptions.map((option) => [option.organizationId, option]),
    );
    if (
        !jointConcedentOrganizationIds.every((organizationId) =>
            eligibleOptionsById.has(organizationId),
        )
    ) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.core.validation.invalid,
            issues: [
                {
                    path: ["jointConcedentOrganizationIds"],
                    messageKeyword: str.core.validation.invalid,
                },
            ],
        });
    }

    const procedureResult = Procedure.create({
        concedentOrganizationId: input.concedentOrganizationId,
        concedentName: concedent.concedentName,
        concessionName: input.concessionName,
        isAboveEuropeanThreshold: input.isAboveEuropeanThreshold,
        jointConcedents: jointConcedentOrganizationIds.map(
            (organizationId) => ({
                organizationId,
                concedentName:
                    eligibleOptionsById.get(organizationId)?.concedentName ??
                    "",
            }),
        ),
    });
    if (!procedureResult.isSuccess) {
        return procedureResult;
    }

    const { procedure } = procedureResult.value;

    const openingDecisionResult = OpeningDecision.create({
        procedureId: procedure.id,
        isForProcedureAboveEuropeanThreshold:
            procedure.isAboveEuropeanThreshold,
    });
    if (!openingDecisionResult.isSuccess) {
        return openingDecisionResult;
    }

    const { openingDecision } = openingDecisionResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.createProcedure,
    });

    await executeInTransaction(async () => {
        await procedureRepository.create(procedure);
        await openingDecisionRepository.create(openingDecision);
        await writeLog({ procedureId: procedure.id });
    });

    return success({ procedureId: procedure.id });
}
