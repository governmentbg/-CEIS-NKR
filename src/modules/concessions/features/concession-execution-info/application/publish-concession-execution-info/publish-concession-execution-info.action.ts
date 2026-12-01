"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import {
    type PublishConcessionExecutionInfoOutcome,
    publishConcessionExecutionInfo,
} from "./publish-concession-execution-info";
import {
    type PublishConcessionExecutionInfoInput,
    publishConcessionExecutionInfoSchema,
} from "./publish-concession-execution-info.validation";

export async function publishConcessionExecutionInfoAction(
    input: PublishConcessionExecutionInfoInput,
): Promise<Result<PublishConcessionExecutionInfoOutcome>> {
    const validationResult = validateInput({
        schema: publishConcessionExecutionInfoSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const [authorized, currentUser] = await Promise.all([
        concessionAuthorizationService.canManageConcessionExecutionInfo({
            executionInfoId: validationResult.value.executionInfoId,
        }),
        authorizationService.getRequiredCurrentUserContext(),
    ]);
    if (!authorized.isSuccess) {
        return authorized;
    }

    const { executionInfo, concession } = authorized.value;

    const result = await publishConcessionExecutionInfo({
        executionInfo,
        concession,
        noticeAuthorEmail: currentUser.email,
    });
    if (!result.isSuccess || result.value.outcome !== "submitted") {
        return result;
    }

    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );
    return result;
}
