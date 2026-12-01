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
import { getConcession } from "../../../concession";
import {
    type CreateConcessionPublicationResult,
    createConcessionPublication,
} from "./create-concession-publication";
import {
    type CreateConcessionPublicationInput,
    createConcessionPublicationSchema,
} from "./create-concession-publication.validation";

export async function createConcessionPublicationAction(
    input: CreateConcessionPublicationInput,
): Promise<Result<CreateConcessionPublicationResult>> {
    const validationResult = validateInput({
        schema: createConcessionPublicationSchema,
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

    const result = await createConcessionPublication({
        concession,
        regime: validationResult.value.regime ?? null,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );
    return result;
}
