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
    type CreateConcessionExecutionInfoResult,
    createConcessionExecutionInfo,
} from "./create-concession-execution-info";
import {
    type CreateConcessionExecutionInfoInput,
    createConcessionExecutionInfoSchema,
} from "./create-concession-execution-info.validation";

export async function createConcessionExecutionInfoAction(
    input: CreateConcessionExecutionInfoInput,
): Promise<Result<CreateConcessionExecutionInfoResult>> {
    const validationResult = validateInput({
        schema: createConcessionExecutionInfoSchema,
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

    const result = await createConcessionExecutionInfo({
        concession,
        reportingYear: validationResult.value.reportingYear,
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
