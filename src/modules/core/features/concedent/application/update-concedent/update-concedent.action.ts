"use server";

import { revalidatePath } from "next/cache";
import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { concedentRepository } from "../../infrastructure/concedent-repository";
import { updateConcedentUseCase } from "./update-concedent";
import {
    type UpdateConcedentFormInput,
    updateConcedentSchema,
} from "./update-concedent.validation";

export async function updateConcedentAction(
    input: UpdateConcedentFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateConcedentSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concedentId } = validationResult.value;

    const [concedent, existingContactDetails] = await Promise.all([
        concedentRepository.findById(concedentId),
        concedentRepository.findContactDetails(concedentId),
    ]);

    if (!concedent || existingContactDetails.length === 0) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.core.concedents.errors.notFound,
            resource: concedentId,
        });
    }

    await authorizationService.requirePermissions({
        organizationId: concedent.organizationId,
        permissions: {
            concedents: [authorizationPermissions.concedents.manage],
        },
    });

    const result = await updateConcedentUseCase(
        validationResult.value,
        concedent,
        existingContactDetails,
    );

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(`/concedent/${concedent.organizationId}/concedent-profile`);
    revalidatePath("/admin/concedents");
    revalidatePath(`/admin/concedents/${concedentId}`);

    return success();
}
