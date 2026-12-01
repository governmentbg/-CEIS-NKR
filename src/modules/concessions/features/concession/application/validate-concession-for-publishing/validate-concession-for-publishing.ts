import "server-only";

import type { Result } from "@/building-blocks/domain/result";
import { validateConcessionDocuments } from "../../../concession-documents";
import {
    type ConcessionPublicationSubmitState,
    getConcessionPublicationSubmitState,
} from "../../../concession-publication";
import type { Concession } from "../../domain/concession";

export interface ConcessionPublishingValidation {
    readonly isValid: boolean;
    readonly concession: Result;
    readonly documents: Result;
    readonly publicationForm: Result<ConcessionPublicationSubmitState>;
}

// The publish precondition report: the concession's own data, the documents its
// law requires, and an award notice holding the ReadyToSubmit checkpoint. Shared
// by the publish use case (as the gate) and the publish step (to list the
// values), so every row carries its own Result rather than collapsing into one
// verdict.
export async function validateConcessionForPublishing(
    concession: Concession,
): Promise<ConcessionPublishingValidation> {
    const [publicationFormResult, documentsResult] = await Promise.all([
        getConcessionPublicationSubmitState(concession),
        validateConcessionDocuments(concession.id, concession.law),
    ]);

    const concessionResult = concession.validateForPublication();

    return {
        isValid:
            concessionResult.isSuccess &&
            publicationFormResult.isSuccess &&
            publicationFormResult.value.readyToSubmit.isSuccess &&
            documentsResult.isSuccess,
        concession: concessionResult,
        documents: documentsResult,
        publicationForm: publicationFormResult,
    };
}
