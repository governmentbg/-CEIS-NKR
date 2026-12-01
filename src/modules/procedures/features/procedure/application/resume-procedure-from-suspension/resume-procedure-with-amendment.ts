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
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import type { Procedure } from "../../domain/procedure";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import { createProcedureAmendmentUseCase } from "../create-procedure-amendment/create-procedure-amendment";

export const resumeProcedureAmendmentOutcome = {
    created: "created",
    reused: "reused",
    pendingPublication: "pendingPublication",
} as const;

export type ResumeProcedureAmendmentOutcome =
    (typeof resumeProcedureAmendmentOutcome)[keyof typeof resumeProcedureAmendmentOutcome];

export type ResumeProcedureWithAmendmentResult = {
    readonly outcome: ResumeProcedureAmendmentOutcome;
    readonly amendmentId: string | null;
};

// Returns a suspended procedure to OPEN and leaves an amendment behind, because
// the deadline for applications and offers has to be extended after a
// suspension. A draft amendment is reused; one being published blocks a second,
// so none is created. Everything commits together: if the amendment cannot be
// created, the procedure stays suspended. The row lock serializes two resumes,
// so the second finds the procedure OPEN and fails.
export async function resumeProcedureWithAmendmentUseCase(
    procedure: Procedure,
): Promise<Result<ResumeProcedureWithAmendmentResult>> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType:
            applicationLogOperationType.resumeProcedureFromSuspension,
    });

    return await executeInTransactionForResult(async () => {
        const lockedProcedure = await procedureRepository.findByIdForUpdate(
            procedure.id,
        );
        if (!lockedProcedure) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
        }

        const resumeResult = lockedProcedure.resumeFromSuspension({
            resumptionAt: new Date(),
        });
        if (!resumeResult.isSuccess) {
            return resumeResult;
        }

        await procedureRepository.update(lockedProcedure);

        const amendmentResult = await ensureAmendment(lockedProcedure);
        if (!amendmentResult.isSuccess) {
            return amendmentResult;
        }

        const { outcome, amendmentId } = amendmentResult.value;
        await writeLog({
            procedureId: lockedProcedure.id,
            resumedToStatus: lockedProcedure.status,
            amendmentId,
            amendmentOutcome: outcome,
        });

        return amendmentResult;
    });
}

async function ensureAmendment(
    procedure: Procedure,
): Promise<Result<ResumeProcedureWithAmendmentResult>> {
    const existingAmendment =
        await procedureRepository.findAmendmentByOriginalId(procedure.id);

    if (existingAmendment === null) {
        const createResult = await createProcedureAmendmentUseCase(procedure);
        if (!createResult.isSuccess) {
            return createResult;
        }

        return success({
            outcome: resumeProcedureAmendmentOutcome.created,
            amendmentId: createResult.value.amendmentId,
        });
    }

    if (existingAmendment.status === ProcedureStatus.Draft) {
        return success({
            outcome: resumeProcedureAmendmentOutcome.reused,
            amendmentId: existingAmendment.id,
        });
    }

    return success({
        outcome: resumeProcedureAmendmentOutcome.pendingPublication,
        amendmentId: null,
    });
}
