import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import {
    applyDocumentContent,
    persistAppliedDocumentContent,
} from "../apply-document-content";
import { loadActiveVersion } from "../load-active-version";
import type { PreliminaryControlDocumentContentInput } from "../preliminary-control-document-content.validation";

export async function savePreliminaryControlDocumentUseCase(
    input: PreliminaryControlDocumentContentInput,
): Promise<Result> {
    return executeInTransactionForResult(async (): Promise<Result> => {
        const loadResult = await loadActiveVersion(input, {
            lockControl: true,
        });
        if (!loadResult.isSuccess) {
            return loadResult;
        }

        const appliedResult = applyDocumentContent(
            loadResult.value.active,
            input.htmlContent,
        );
        if (!appliedResult.isSuccess) {
            return appliedResult;
        }

        await persistAppliedDocumentContent(appliedResult.value);

        return success();
    });
}
