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
    type CreateConcessionAmendmentNoticeResult,
    createConcessionAmendmentNotice,
} from "./create-concession-amendment-notice";
import {
    type CreateConcessionAmendmentNoticeInput,
    createConcessionAmendmentNoticeSchema,
} from "./create-concession-amendment-notice.validation";

export async function createConcessionAmendmentNoticeAction(
    input: CreateConcessionAmendmentNoticeInput,
): Promise<Result<CreateConcessionAmendmentNoticeResult>> {
    const validationResult = validateInput({
        schema: createConcessionAmendmentNoticeSchema,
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

    const result = await createConcessionAmendmentNotice({
        concession,
        modificationGround: validationResult.value.modificationGround ?? null,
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
