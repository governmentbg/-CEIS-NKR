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
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import type { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";
import { generateOpeningDecisionDocumentUseCase } from "./generate-opening-decision-document";
import {
    type GenerateOpeningDecisionDocumentFormInput,
    generateOpeningDecisionDocumentSchema,
} from "./generate-opening-decision-document.validation";

export type GenerateOpeningDecisionDocumentActionResult = {
    readonly openingDecisionDocumentId: string;
    readonly documentId: string;
};

export async function generateOpeningDecisionDocumentAction(
    input: GenerateOpeningDecisionDocumentFormInput,
): Promise<Result<GenerateOpeningDecisionDocumentActionResult>> {
    const validationResult = validateInput({
        schema: generateOpeningDecisionDocumentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const openingDecision = await openingDecisionRepository.findById(
        validationResult.value.openingDecisionId,
    );
    if (!openingDecision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageOpeningDecision(
        openingDecision,
    );

    const result = await generateOpeningDecisionDocumentUseCase(
        openingDecision,
        validationResult.value.type as OpeningDecisionDocumentType,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}/opening-decision`,
    );

    return success({
        openingDecisionDocumentId: result.value.openingDecisionDocumentId,
        documentId: result.value.documentId,
    });
}
