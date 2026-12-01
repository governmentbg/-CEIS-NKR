import type { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import {
    aggregateStepCompletion,
    publicationFormStepCompletion,
    type StepCompletion,
} from "@/components/common/step-completion";
import { ConcessionStatus } from "../../domain/concession-status";

export interface ConcessionStepCompletionPublicationForm {
    readonly publicationId: string;
    readonly status: PublicationFormStatus;
}

export interface ConcessionStepCompletionInput {
    readonly concessionStatus: ConcessionStatus;
    readonly isAmendment: boolean;
    readonly isBasicDataComplete: boolean;
    readonly hasOwnPublicationForm: boolean;
    readonly publicationForms: readonly ConcessionStepCompletionPublicationForm[];
    readonly areDocumentsComplete: boolean;
    readonly areDocumentsLockedByAmendment: boolean;
    readonly isAwaitingGazetteConfirmation: boolean;
    // A Формуляр is parked at Submitted until its TED companion publishes
    // (docs/adr/0023-zk-annex4-exception-concessions.md).
    readonly isAwaitingCompanionPublication: boolean;
}

export interface ConcessionStepCompletion {
    readonly basicData: StepCompletion;
    readonly documents: StepCompletion;
    readonly publicationForms: StepCompletion;
    readonly publicationFormsById: Readonly<Record<string, StepCompletion>>;
    readonly publication: StepCompletion | null;
}

function draftState(isComplete: boolean): StepCompletion {
    return isComplete ? "complete" : "inProgress";
}

// Documents stay a pencil on an open concession because that page still accepts
// the termination act, the handover protocol and other termination documents,
// and the section holding them is empty until the officer starts terminating.
// Every other status outside a draft refuses every upload, so the gray check
// there promises a lock that exists (docs/adr/0017).
function documentsState(input: ConcessionStepCompletionInput): StepCompletion {
    if (input.areDocumentsLockedByAmendment) {
        return "locked";
    }

    switch (input.concessionStatus) {
        case ConcessionStatus.Draft:
            return draftState(input.areDocumentsComplete);
        case ConcessionStatus.Open:
            return "inProgress";
        default:
            return "locked";
    }
}

export function resolveConcessionStepCompletion(
    input: ConcessionStepCompletionInput,
): ConcessionStepCompletion {
    const isDraft = input.concessionStatus === ConcessionStatus.Draft;

    const publicationFormsById = Object.fromEntries(
        input.publicationForms.map((form) => [
            form.publicationId,
            publicationFormStepCompletion(form.status),
        ]),
    );
    const requiresOwnPublicationForm = input.isAmendment || isDraft;

    return {
        basicData: isDraft ? draftState(input.isBasicDataComplete) : "locked",
        documents: documentsState(input),
        publicationForms: aggregateStepCompletion(
            Object.values(publicationFormsById),
            requiresOwnPublicationForm && !input.hasOwnPublicationForm,
        ),
        publicationFormsById,
        publication:
            input.isAwaitingGazetteConfirmation ||
            input.isAwaitingCompanionPublication
                ? "inProgress"
                : null,
    };
}
