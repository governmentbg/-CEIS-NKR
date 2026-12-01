"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { confirmConcessionGazettePublication } from "./confirm-concession-gazette-publication";
import {
    type ConfirmConcessionGazettePublicationInput,
    confirmConcessionGazettePublicationSchema,
} from "./confirm-concession-gazette-publication.validation";

export async function confirmConcessionGazettePublicationAction(
    input: ConfirmConcessionGazettePublicationInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: confirmConcessionGazettePublicationSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const authorizationResult =
        await concessionAuthorizationService.canManageConcessionPublication(
            validationResult.value.concessionPublicationId,
        );
    if (!authorizationResult.isSuccess) {
        return authorizationResult;
    }

    const { concessionPublication, concession } = authorizationResult.value;

    const result = await confirmConcessionGazettePublication({
        concessionPublication,
        concession,
        stateGazetteIssueNumber: validationResult.value.stateGazetteIssueNumber,
        stateGazetteIssueDate: validationResult.value.stateGazetteIssueDate,
    });
    if (!result.isSuccess) {
        return result;
    }

    // Confirming publishes the concession, which opens it and locks every step
    // page in the wizard, so the whole subtree is revalidated.
    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );

    return result;
}
