import "server-only";

import type { Result } from "@/building-blocks/domain/result";
import {
    type ConcessionPublicationSubmitState,
    getConcessionPublicationSubmitState,
} from "../../../../concession-publication";
import type { Concession } from "../../../domain/concession";
import { getAmendmentDocumentsValidation } from "../../get-amendment-documents-validation/get-amendment-documents-validation";
import { getAmendmentTermContext } from "../../get-amendment-term-context/get-amendment-term-context";

export interface ConcessionAmendmentPublishingValidation {
    readonly isValid: boolean;
    readonly concession: Result;
    readonly publicationForm: Result<ConcessionPublicationSubmitState>;
    readonly documents: Result;
}

// The amendment counterpart of validateConcessionForPublishing: three gates
// rather than the procedure amendment's four, because the решение is an uploaded
// document checked with the rest of the amendment's documents rather than a
// signed decision entity of its own.
//
// The amendment notice must hold the ReadyToSubmit checkpoint for the reason the
// award notice does: the submit flow revalidates anyway, but requiring a
// deliberate validation pass first stops an unchecked notice reaching the
// publisher.
export async function validateConcessionAmendmentForPublishing(
    concession: Concession,
): Promise<ConcessionAmendmentPublishingValidation> {
    const [publicationFormResult, documentsResult, amendmentTermContext] =
        await Promise.all([
            getConcessionPublicationSubmitState(concession),
            getAmendmentDocumentsValidation(concession),
            getAmendmentTermContext(concession),
        ]);

    const concessionResult =
        concession.validateForPublication(amendmentTermContext);

    return {
        isValid:
            concessionResult.isSuccess &&
            publicationFormResult.isSuccess &&
            publicationFormResult.value.readyToSubmit.isSuccess &&
            documentsResult.isSuccess,
        concession: concessionResult,
        publicationForm: publicationFormResult,
        documents: documentsResult,
    };
}
