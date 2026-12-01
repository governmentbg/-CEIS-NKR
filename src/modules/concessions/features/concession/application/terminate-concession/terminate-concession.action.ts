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
import { terminateConcession } from "./terminate-concession";
import {
    type TerminateConcessionFormInput,
    terminateConcessionSchema,
} from "./terminate-concession.validation";

export async function terminateConcessionAction(
    input: TerminateConcessionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: terminateConcessionSchema,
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

    const result = await terminateConcession(concession.id);
    if (!result.isSuccess) {
        return result;
    }

    // Terminating locks every step page in the wizard, so the whole subtree is
    // revalidated rather than the documents page alone.
    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );
    return result;
}
