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
import type { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

export interface ProcedurePublicationSubmitState {
    readonly procedurePublicationId: string;
    readonly status: ProcedurePublicationStatus;
    readonly readyToSubmit: Result;
}

// The ready-to-submit check gates publishing, so it reads the publication
// form itself rather than the link's mirrored status: the mirror is updated by
// a queued domain event and trails the form, which would refuse a publish the
// operator just validated. The mirrored status is still reported for display.
export async function getProcedurePublicationSubmitState(
    procedureId: string,
): Promise<Result<ProcedurePublicationSubmitState>> {
    const procedurePublication =
        await procedurePublicationRepository.findByProcedureId(procedureId);

    if (!procedurePublication) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    const publicationForm = await publicationFormReadOnlyRepository.findById(
        procedurePublication.publicationFormId,
    );

    if (!publicationForm) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    return success({
        procedurePublicationId: procedurePublication.id,
        status: procedurePublication.status,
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
