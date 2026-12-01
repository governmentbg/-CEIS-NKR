"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";
import {
    type GetSignedTerminationDecisionDownloadUrlResult,
    getSignedTerminationDecisionDownloadUrlUseCase,
} from "./get-signed-termination-decision-download-url";
import {
    type GetSignedTerminationDecisionDownloadUrlFormInput,
    getSignedTerminationDecisionDownloadUrlSchema,
} from "./get-signed-termination-decision-download-url.validation";

export async function getSignedTerminationDecisionDownloadUrlAction(
    input: GetSignedTerminationDecisionDownloadUrlFormInput,
): Promise<Result<GetSignedTerminationDecisionDownloadUrlResult>> {
    const validationResult = validateInput({
        schema: getSignedTerminationDecisionDownloadUrlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const terminationDecision = await terminationDecisionRepository.findById(
        validationResult.value.terminationDecisionId,
    );
    if (!terminationDecision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.terminationDecisionNotFound,
        });
    }

    await procedureAuthorizationService.canManageTerminationDecision(
        terminationDecision,
    );

    return await getSignedTerminationDecisionDownloadUrlUseCase(
        terminationDecision,
    );
}
