"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { terminationInfoPath } from "../termination-info-path";
import { generateConcessionTerminationInfoDocument } from "./generate-concession-termination-info-document";
import {
    type GenerateConcessionTerminationInfoDocumentInput,
    generateConcessionTerminationInfoDocumentSchema,
} from "./generate-concession-termination-info-document.validation";

export async function generateConcessionTerminationInfoDocumentAction(
    input: GenerateConcessionTerminationInfoDocumentInput,
): Promise<Result<{ documentId: string }>> {
    const validationResult = validateInput({
        schema: generateConcessionTerminationInfoDocumentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const authorized =
        await concessionAuthorizationService.canManageConcessionTerminationInfo(
            { terminationInfoId: validationResult.value.terminationInfoId },
        );
    if (!authorized.isSuccess) {
        return authorized;
    }

    const { terminationInfo, concession } = authorized.value;

    const result = await generateConcessionTerminationInfoDocument(
        terminationInfo,
        concession,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(terminationInfoPath(concession));

    return result;
}
