"use server";

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { loadPublicationForAction } from "../load-publication-for-action";
import { confirmProcedureGazettePublication } from "./confirm-procedure-gazette-publication";
import {
    type ConfirmProcedureGazettePublicationInput,
    confirmProcedureGazettePublicationSchema,
} from "./confirm-procedure-gazette-publication.validation";

export async function confirmProcedureGazettePublicationAction(
    input: ConfirmProcedureGazettePublicationInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: confirmProcedureGazettePublicationSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    await procedureAuthorizationService.canManageProcedurePublication(
        validationResult.value.procedurePublicationId,
    );

    const target = await loadPublicationForAction(
        validationResult.value.procedurePublicationId,
    );
    if (!target) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const result = await confirmProcedureGazettePublication({
        procedurePublicationId: validationResult.value.procedurePublicationId,
        procedure: target.procedure,
        stateGazetteIssueNumber: validationResult.value.stateGazetteIssueNumber,
        stateGazetteIssueDate: validationResult.value.stateGazetteIssueDate,
    });
    if (!result.isSuccess) {
        return result;
    }

    // Confirming publishes the procedure, which opens it and locks every step
    // page in the wizard, so the whole subtree is revalidated.
    revalidatePath(
        `/concedent/${target.procedure.concedentOrganizationId}/procedures/${target.procedure.id}`,
        "layout",
    );

    return result;
}
