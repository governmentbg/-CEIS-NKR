import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { getRequiredProcedureDocumentTypes } from "../../domain/procedure-document-type";
import { procedureDocumentReadOnlyRepository } from "../../infrastructure/procedure-document-read-only-repository";

export async function validateProcedureDocuments(
    procedureId: string,
): Promise<Result> {
    const activeTypes =
        await procedureDocumentReadOnlyRepository.findActiveTypes(procedureId);
    const activeTypeSet = new Set(activeTypes);

    const missingTypes = getRequiredProcedureDocumentTypes().filter(
        (type) => !activeTypeSet.has(type),
    );

    if (missingTypes.length === 0) {
        return success();
    }

    const issues: ValidationIssue[] = missingTypes.map((type) => ({
        path: ["type", type],
        messageKeyword:
            str.procedures.errors.procedureDocumentRequiredTypeMissing,
    }));

    return failure({
        kind: failureKind.validation,
        messageKeyword:
            str.procedures.errors.procedureDocumentRequiredTypeMissing,
        issues,
    });
}
