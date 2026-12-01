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
import { terminationInfoPath } from "../termination-info-path";
import { createConcessionTerminationInfo } from "./create-concession-termination-info";
import {
    type CreateConcessionTerminationInfoInput,
    createConcessionTerminationInfoSchema,
} from "./create-concession-termination-info.validation";

export async function createConcessionTerminationInfoAction(
    input: CreateConcessionTerminationInfoInput,
): Promise<Result<{ terminationInfoId: string }>> {
    const validationResult = validateInput({
        schema: createConcessionTerminationInfoSchema,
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

    const result = await createConcessionTerminationInfo(concession);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(terminationInfoPath(concession));

    return result;
}
