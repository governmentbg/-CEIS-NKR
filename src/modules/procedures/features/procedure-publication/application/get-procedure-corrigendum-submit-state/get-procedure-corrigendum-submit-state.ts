import "server-only";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    publicationFormReadOnlyRepository,
} from "@/building-blocks/publication-forms-shared";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";
import type { ProcedurePublicationSubmitState } from "../get-procedure-publication-submit-state/get-procedure-publication-submit-state";

// The corrigendum counterpart of getProcedurePublicationSubmitState, and it
// reads the ready-to-submit checkpoint the same way: from the publication form
// itself rather than the link's mirrored status, which is updated by a queued
// domain event and trails the form — reading the mirror would refuse a publish
// the operator just validated. The mirrored status is still reported for display.
export async function getProcedureCorrigendumSubmitState(
    procedureId: string,
): Promise<Result<ProcedurePublicationSubmitState>> {
    const corrigendum =
        await procedurePublicationRepository.findCorrigendumByProcedureId(
            procedureId,
        );

    if (!corrigendum) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    const publicationForm = await publicationFormReadOnlyRepository.findById(
        corrigendum.publicationFormId,
    );

    if (!publicationForm) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    return success({
        procedurePublicationId: corrigendum.id,
        status: corrigendum.status,
        readyToSubmit:
            publicationForm.status === PublicationFormStatus.ReadyToSubmit
                ? success()
                : failure({
                      kind: failureKind.state,
                      messageKeyword:
                          keywords.procedures.errors
                              .publicationFormNotReadyToSubmit,
                  }),
    });
}
