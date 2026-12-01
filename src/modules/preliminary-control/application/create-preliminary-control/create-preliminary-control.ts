import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { ProcedureBatchPreliminaryControl } from "../../domain/procedure-batch-preliminary-control";
import { ProcedureBatchPreliminaryControlDocument } from "../../domain/procedure-batch-preliminary-control-document";
import { procedureBatchPreliminaryControlDocumentTypes } from "../../domain/procedure-batch-preliminary-control-document-type";
import { procedureBatchPreliminaryControlDocumentRepository } from "../../infrastructure/procedure-batch-preliminary-control-document-repository";
import { procedureBatchPreliminaryControlRepository } from "../../infrastructure/procedure-batch-preliminary-control-repository";
import type { CreatePreliminaryControlInput } from "./create-preliminary-control.validation";

export async function createPreliminaryControlUseCase(
    input: CreatePreliminaryControlInput,
): Promise<Result<{ readonly controlId: string }>> {
    const createResult = ProcedureBatchPreliminaryControl.create({
        name: input.name,
    });
    if (!createResult.isSuccess) {
        return createResult;
    }
    const { control } = createResult.value;
    const documents = procedureBatchPreliminaryControlDocumentTypes.map(
        (type) =>
            ProcedureBatchPreliminaryControlDocument.createInitial({
                controlId: control.id,
                type,
            }),
    );

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedureBatchPreliminaryControl,
        operationType:
            applicationLogOperationType.createProcedureBatchPreliminaryControl,
    });

    await executeInTransaction(async () => {
        await procedureBatchPreliminaryControlRepository.create(control);
        await procedureBatchPreliminaryControlDocumentRepository.createMany(
            documents,
        );
        await writeLog({
            preliminaryControlId: control.id,
            name: control.name,
        });
    });

    return success({ controlId: control.id });
}
