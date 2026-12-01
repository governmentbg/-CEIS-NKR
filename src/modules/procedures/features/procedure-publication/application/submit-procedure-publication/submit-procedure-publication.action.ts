"use server";

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { isProductionEnvironment } from "@/building-blocks/infrastructure/environment";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { loadPublicationForAction } from "../load-publication-for-action";
import {
    type SubmitProcedurePublicationOutcome,
    submitProcedurePublication,
} from "./submit-procedure-publication";
import {
    type SubmitProcedurePublicationInput,
    submitProcedurePublicationSchema,
} from "./submit-procedure-publication.validation";

// Development-only escape hatch that submits the bare publication form
// without the procedure publish gates. Real publishing must go through
// publishProcedureAction, which validates the procedure, its opening
// decision and the form checkpoint before submitting.
export async function submitProcedurePublicationAction(
    input: SubmitProcedurePublicationInput,
): Promise<Result<SubmitProcedurePublicationOutcome>> {
    if (isProductionEnvironment()) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.forbidden,
        });
    }

    const validationResult = validateInput({
        schema: submitProcedurePublicationSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const [target, currentUser] = await Promise.all([
        loadPublicationForAction(validationResult.value.procedurePublicationId),
        authorizationService.getRequiredCurrentUserContext(),
    ]);
    if (!target) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageProcedure(target.procedure);

    const result = await submitProcedurePublication({
        procedurePublicationId: validationResult.value.procedurePublicationId,
        procedure: target.procedure,
        noticeAuthorEmail: currentUser.email,
    });
    if (!result.isSuccess || result.value.outcome === "validationFailed") {
        return result;
    }

    revalidatePath(
        `/concedent/${target.procedure.concedentOrganizationId}/procedures/${target.procedure.id}`,
    );
    return result;
}
