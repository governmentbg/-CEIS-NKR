import "server-only";

import { keywords } from "../../../domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../domain/result";
import type { PublicationForm } from "../../domain/publication-form";
import { PublicationFormStatus } from "../../domain/publication-form-status";

export function checkSubmittableStatus(form: PublicationForm): Result {
    if (form.status === PublicationFormStatus.Submitting) {
        return failure({
            kind: failureKind.state,
            messageKeyword: keywords.publicationForms.errors.submissionInFlight,
        });
    }

    if (
        form.status !== PublicationFormStatus.Draft &&
        form.status !== PublicationFormStatus.ReadyToSubmit &&
        form.status !== PublicationFormStatus.PublicationFailed
    ) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.publicationForms.errors.invalidStatusTransition,
        });
    }

    return success();
}
