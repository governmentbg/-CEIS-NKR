import type { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import type { StepCompletion } from "./step-completion";

const publicationFormStates: Readonly<
    Record<PublicationFormStatus, StepCompletion>
> = {
    draft: "inProgress",
    publication_failed: "inProgress",
    ready_to_submit: "complete",
    submitting: "locked",
    submitted: "locked",
    published: "locked",
};

export function publicationFormStepCompletion(
    status: PublicationFormStatus,
): StepCompletion {
    return publicationFormStates[status];
}

export function aggregateStepCompletion(
    children: readonly StepCompletion[],
    isRequiredChildMissing: boolean,
): StepCompletion {
    if (isRequiredChildMissing || children.includes("inProgress")) {
        return "inProgress";
    }

    return children.includes("complete") ? "complete" : "locked";
}
