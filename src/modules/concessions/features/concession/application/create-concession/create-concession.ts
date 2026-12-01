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
    getConcedentOrganizationNameAndType,
} from "@/modules/core/contract";
import { Concession } from "../../domain/concession";
import { concessionRepository } from "../../infrastructure/concession-repository";
import type { CreateConcessionValidatedInput } from "./create-concession.validation";

export async function createConcessionUseCase(
    input: CreateConcessionValidatedInput & { concedentOrganizationId: string },
): Promise<Result<{ concessionId: string }>> {
    const [contactDetailsValid, concedent] = await Promise.all([
        areConcedentContactDetailsValid(input.concedentOrganizationId),
        getConcedentOrganizationNameAndType(input.concedentOrganizationId),
    ]);

    if (!contactDetailsValid || concedent === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.myConcessions.create.profileRequired
                    .description,
        });
    }

    const concessionResult =
        input.kind === "zkAnnex4Exception"
            ? Concession.createAnnex4Exception({
                  concedentOrganizationId: input.concedentOrganizationId,
                  concessionName: input.concessionName,
                  concedentName: concedent.concedentName,
                  isAboveEuropeanThreshold: input.isAboveEuropeanThreshold,
              })
            : Concession.create({
                  concedentOrganizationId: input.concedentOrganizationId,
                  law: input.law,
                  concessionName: input.concessionName,
                  concedentName: concedent.concedentName,
                  concedentType: concedent.concedentType,
              });
    if (!concessionResult.isSuccess) {
        return concessionResult;
    }

    const { concession } = concessionResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType: applicationLogOperationType.createConcession,
    });

    await executeInTransaction(async () => {
        await concessionRepository.create(concession);
        await writeLog({
            concessionId: concession.id,
            origin: concession.origin,
        });
    });

    return success({ concessionId: concession.id });
}
