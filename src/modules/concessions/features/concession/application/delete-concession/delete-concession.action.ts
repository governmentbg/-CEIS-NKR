"use server";

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../get-concession/get-concession";
import { deleteConcession } from "./delete-concession";
import {
    type DeleteConcessionFormInput,
    deleteConcessionSchema,
} from "./delete-concession.validation";

export async function deleteConcessionAction(
    input: DeleteConcessionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: deleteConcessionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const concession = await getConcession(validationResult.value.concessionId);
    if (!concession) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    await concessionAuthorizationService.canManageConcession(concession);

    const result = await deleteConcession(concession);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );
    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions`,
    );
    return result;
}
