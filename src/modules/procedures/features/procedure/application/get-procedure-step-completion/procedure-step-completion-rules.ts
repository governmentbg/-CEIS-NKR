import type { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import {
    aggregateStepCompletion,
    publicationFormStepCompletion,
    type StepCompletion,
} from "@/components/common/step-completion";
// Imported by file path rather than the concessionaire-selection-decision
// barrel: that feature already depends on the procedure feature, so routing this
// back-edge through its index would make the feature dependency graph cyclic.
import type { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import { isProcedureLifecycleActionExecutable } from "../../domain/procedure-lifecycle-actions";
import {
    isEndedProcedureStatus,
    ProcedureStatus,
} from "../../domain/procedure-status";

export interface ProcedureStepCompletionPublicationForm {
    readonly publicationId: string;
    readonly status: PublicationFormStatus;
}

export interface ProcedureStepCompletionAmendmentDecision {
    readonly id: string;
    readonly isBeingPrepared: boolean;
    readonly isSigned: boolean;
}

export interface ProcedureStepCompletionDecision {
    readonly isSigned: boolean;
}

export interface ProcedureStepCompletionSelectionDecision
    extends ProcedureStepCompletionDecision {
    readonly id: string;
    readonly kind: ConcessionaireSelectionDecisionKind;
}

export interface ProcedureStepCompletionBatch {
    readonly status: ProcedureBatchStatus;
    readonly isClosable: boolean;
}

export interface ProcedureStepCompletionComplaints {
    /** A complaint whose data entry is unfinished (DRAFT or FILLED). */
    readonly hasLiveComplaint: boolean;
    readonly hasPublishedComplaint: boolean;
}

export interface ProcedureStepCompletionInput {
    readonly procedureStatus: ProcedureStatus;
    readonly isAmendment: boolean;
    readonly isAwaitingEnrichment: boolean;
    readonly isBasicDataComplete: boolean;
    readonly hasOwnPublicationForm: boolean;
    readonly publicationForms: readonly ProcedureStepCompletionPublicationForm[];
    readonly isOpeningDecisionSigned: boolean;
    readonly amendmentDecisions: readonly ProcedureStepCompletionAmendmentDecision[];
    readonly concessionaireSelectionDecisions: readonly ProcedureStepCompletionSelectionDecision[];
    readonly terminationDecision: ProcedureStepCompletionDecision | null;
    readonly areDocumentsComplete: boolean;
    readonly areDocumentsLockedByAmendment: boolean;
    readonly isAwaitingGazetteConfirmation: boolean;
    readonly complaints: ProcedureStepCompletionComplaints;
    /** Null while the procedure is in no registry file yet. */
    readonly batch: ProcedureStepCompletionBatch | null;
}

export interface ProcedureStepCompletion {
    readonly basicData: StepCompletion;
    readonly publicationForms: StepCompletion;
    readonly publicationFormsById: Readonly<Record<string, StepCompletion>>;
    readonly decisions: StepCompletion;
    readonly openingDecision: StepCompletion;
    readonly amendmentDecisionsById: Readonly<Record<string, StepCompletion>>;
    readonly concessionaireSelectionDecisionsById: Readonly<
        Record<string, StepCompletion>
    >;
    readonly terminationDecision: StepCompletion | null;
    readonly documents: StepCompletion;
    readonly complaints: StepCompletion | null;
    readonly publication: StepCompletion | null;
    readonly management: StepCompletion | null;
    readonly batch: StepCompletion | null;
}

// The pencil means "an action is waiting for you": a file whose procedures
// have all ended is waiting to be closed. While one still runs the slot stays
// empty rather than nagging, and a closed file is locked for good.
function batchState(
    batch: ProcedureStepCompletionBatch | null,
): StepCompletion | null {
    if (batch === null) {
        return null;
    }

    if (batch.status === ProcedureBatchStatus.Closed) {
        return "locked";
    }

    return batch.isClosable ? "inProgress" : null;
}

function signedDecisionState(
    isSigned: boolean,
    isCurrentPhase: boolean,
): StepCompletion {
    if (!isSigned) {
        return "inProgress";
    }

    return isCurrentPhase ? "complete" : "locked";
}

function draftState(isComplete: boolean): StepCompletion {
    return isComplete ? "complete" : "inProgress";
}

function documentsState(
    input: ProcedureStepCompletionInput,
    isDraft: boolean,
): StepCompletion {
    if (input.areDocumentsLockedByAmendment) {
        return "locked";
    }

    return isDraft ? draftState(input.areDocumentsComplete) : "inProgress";
}

function complaintsState(
    procedureStatus: ProcedureStatus,
    complaints: ProcedureStepCompletionComplaints,
): StepCompletion | null {
    if (
        !isEndedProcedureStatus(procedureStatus) ||
        complaints.hasLiveComplaint
    ) {
        return "inProgress";
    }

    return complaints.hasPublishedComplaint ? "locked" : null;
}

export function resolveProcedureStepCompletion(
    input: ProcedureStepCompletionInput,
): ProcedureStepCompletion {
    const isDraft = input.procedureStatus === ProcedureStatus.Draft;

    const publicationFormsById = Object.fromEntries(
        input.publicationForms.map((form) => [
            form.publicationId,
            publicationFormStepCompletion(form.status),
        ]),
    );
    const requiresOwnPublicationForm = input.isAmendment || isDraft;

    const openingDecision =
        !input.isAmendment && isDraft
            ? signedDecisionState(input.isOpeningDecisionSigned, true)
            : "locked";
    const amendmentDecisionsById = Object.fromEntries(
        input.amendmentDecisions.map((decision) => [
            decision.id,
            decision.isBeingPrepared
                ? signedDecisionState(decision.isSigned, true)
                : "locked",
        ]),
    );
    const concessionaireSelectionDecisionsById = Object.fromEntries(
        input.concessionaireSelectionDecisions.map((decision) => [
            decision.id,
            signedDecisionState(
                decision.isSigned,
                input.procedureStatus === ProcedureStatus.Open,
            ),
        ]),
    );
    const terminationDecision =
        input.terminationDecision === null
            ? null
            : signedDecisionState(
                  input.terminationDecision.isSigned,
                  input.procedureStatus !== ProcedureStatus.Terminated,
              );

    return {
        basicData: isDraft ? draftState(input.isBasicDataComplete) : "locked",
        publicationForms: aggregateStepCompletion(
            Object.values(publicationFormsById),
            requiresOwnPublicationForm && !input.hasOwnPublicationForm,
        ),
        publicationFormsById,
        decisions: aggregateStepCompletion(
            [
                openingDecision,
                ...Object.values(amendmentDecisionsById),
                ...Object.values(concessionaireSelectionDecisionsById),
                ...(terminationDecision === null ? [] : [terminationDecision]),
            ],
            false,
        ),
        openingDecision,
        amendmentDecisionsById,
        concessionaireSelectionDecisionsById,
        terminationDecision,
        documents: documentsState(input, isDraft),
        complaints: complaintsState(input.procedureStatus, input.complaints),
        publication: input.isAwaitingGazetteConfirmation ? "inProgress" : null,
        management: isProcedureLifecycleActionExecutable({
            status: input.procedureStatus,
            isAmendment: input.isAmendment,
            isAwaitingEnrichment: input.isAwaitingEnrichment,
        })
            ? "inProgress"
            : null,
        batch: batchState(input.batch),
    };
}
