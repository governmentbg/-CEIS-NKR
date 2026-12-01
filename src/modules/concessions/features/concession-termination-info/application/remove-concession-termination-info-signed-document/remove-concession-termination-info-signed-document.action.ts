"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { terminationInfoPath } from "../termination-info-path";
import { removeConcessionTerminationInfoSignedDocument } from "./remove-concession-termination-info-signed-document";
import {
    type RemoveConcessionTerminationInfoSignedDocumentInput,
    removeConcessionTerminationInfoSignedDocumentSchema,
} from "./remove-concession-termination-info-signed-document.validation";

export async function removeConcessionTerminationInfoSignedDocumentAction(
    input: RemoveConcessionTerminationInfoSignedDocumentInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: removeConcessionTerminationInfoSignedDocumentSchema,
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

    const result =
        await removeConcessionTerminationInfoSignedDocument(terminationInfo);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(terminationInfoPath(concession));

    return result;
}
