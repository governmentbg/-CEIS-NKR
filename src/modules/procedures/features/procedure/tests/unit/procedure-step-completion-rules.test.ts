import { describe, expect, it } from "vitest";

import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import {
    type ProcedureStepCompletionInput,
    resolveProcedureStepCompletion,
} from "../../application/get-procedure-step-completion/procedure-step-completion-rules";
import { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import { ProcedureStatus } from "../../domain/procedure-status";

const noticeId = "notice-1";
const corrigendumId = "corrigendum-1";
const appliedDecisionId = "amendment-decision-applied";
const firstRankedDecisionId = "selection-decision-first";
const secondRankedDecisionId = "selection-decision-second";

function firstRanked(isSigned: boolean) {
    return {
        id: firstRankedDecisionId,
        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
        isSigned,
    };
}

function secondRanked(isSigned: boolean) {
    return {
        id: secondRankedDecisionId,
        kind: ConcessionaireSelectionDecisionKind.SecondRanked,
        isSigned,
    };
}
const preparedDecisionId = "amendment-decision-prepared";

const nonDraftStatuses = [
    ProcedureStatus.PendingPublication,
    ProcedureStatus.Open,
    ProcedureStatus.Suspended,
    ProcedureStatus.Completed,
    ProcedureStatus.Terminated,
] as const;

function draftOriginal(
    overrides: Partial<ProcedureStepCompletionInput> = {},
): ProcedureStepCompletionInput {
    return {
        procedureStatus: ProcedureStatus.Draft,
        isAmendment: false,
        isAwaitingEnrichment: false,
        isBasicDataComplete: false,
        hasOwnPublicationForm: false,
        publicationForms: [],
        isOpeningDecisionSigned: false,
        amendmentDecisions: [],
        concessionaireSelectionDecisions: [],
        terminationDecision: null,
        areDocumentsComplete: false,
        areDocumentsLockedByAmendment: false,
        isAwaitingGazetteConfirmation: false,
        complaints: { hasLiveComplaint: false, hasPublishedComplaint: false },
        batch: null,
        ...overrides,
    };
}

function publishedOriginal(
    status: ProcedureStatus = ProcedureStatus.Open,
    overrides: Partial<ProcedureStepCompletionInput> = {},
): ProcedureStepCompletionInput {
    return draftOriginal({
        procedureStatus: status,
        isBasicDataComplete: false,
        hasOwnPublicationForm: true,
        publicationForms: [
            {
                publicationId: noticeId,
                status: PublicationFormStatus.Published,
            },
        ],
        isOpeningDecisionSigned: true,
        areDocumentsComplete: true,
        ...overrides,
    });
}

function draftAmendment(
    overrides: Partial<ProcedureStepCompletionInput> = {},
): ProcedureStepCompletionInput {
    return draftOriginal({
        isAmendment: true,
        isBasicDataComplete: true,
        publicationForms: [
            {
                publicationId: noticeId,
                status: PublicationFormStatus.Published,
            },
        ],
        isOpeningDecisionSigned: true,
        amendmentDecisions: [
            { id: appliedDecisionId, isBeingPrepared: false, isSigned: true },
            { id: preparedDecisionId, isBeingPrepared: true, isSigned: false },
        ],
        areDocumentsComplete: true,
        ...overrides,
    });
}

describe("resolveProcedureStepCompletion", () => {
    describe("success", () => {
        describe("basic data", () => {
            it("returns complete for a draft whose publication validation passes", () => {
                // Arrange
                const input = draftOriginal({ isBasicDataComplete: true });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.basicData).toBe("complete");
            });

            it("returns inProgress for a draft whose publication validation fails", () => {
                // Arrange
                const input = draftOriginal({ isBasicDataComplete: false });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.basicData).toBe("inProgress");
            });

            it("returns complete for a draft amendment whose publication validation passes", () => {
                // Arrange
                const input = draftAmendment({ isBasicDataComplete: true });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.basicData).toBe("complete");
            });

            it.each(nonDraftStatuses)(
                "returns locked for a procedure in %s",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status, {
                        isBasicDataComplete: true,
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.basicData).toBe("locked");
                },
            );
        });

        describe("publication forms", () => {
            it.each([
                [PublicationFormStatus.Draft, "inProgress"],
                [PublicationFormStatus.PublicationFailed, "inProgress"],
                [PublicationFormStatus.ReadyToSubmit, "complete"],
                [PublicationFormStatus.Submitting, "locked"],
                [PublicationFormStatus.Submitted, "locked"],
                [PublicationFormStatus.Published, "locked"],
            ] as const)("maps a form in %s to %s", (status, expected) => {
                // Arrange
                const input = draftOriginal({
                    hasOwnPublicationForm: true,
                    publicationForms: [{ publicationId: noticeId, status }],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.publicationFormsById[noticeId]).toBe(expected);
            });

            it("returns inProgress for the step of a draft original without a notice", () => {
                // Arrange
                const input = draftOriginal({
                    hasOwnPublicationForm: false,
                    publicationForms: [],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("inProgress");
                expect(result.publicationFormsById).toEqual({});
            });

            it("returns inProgress for the step of an amendment without a corrigendum despite the published notice", () => {
                // Arrange
                const input = draftAmendment({ hasOwnPublicationForm: false });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("inProgress");
                expect(result.publicationFormsById[noticeId]).toBe("locked");
            });

            it("returns inProgress for the step while any form is inProgress", () => {
                // Arrange
                const input = draftAmendment({
                    hasOwnPublicationForm: true,
                    publicationForms: [
                        {
                            publicationId: noticeId,
                            status: PublicationFormStatus.Published,
                        },
                        {
                            publicationId: corrigendumId,
                            status: PublicationFormStatus.Draft,
                        },
                    ],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("inProgress");
            });

            it("returns complete for the step when a form is complete and none is inProgress", () => {
                // Arrange
                const input = draftAmendment({
                    hasOwnPublicationForm: true,
                    publicationForms: [
                        {
                            publicationId: noticeId,
                            status: PublicationFormStatus.Published,
                        },
                        {
                            publicationId: corrigendumId,
                            status: PublicationFormStatus.ReadyToSubmit,
                        },
                    ],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("complete");
            });

            it("returns complete for the step of a draft original whose notice is validated", () => {
                // Arrange
                const input = draftOriginal({
                    hasOwnPublicationForm: true,
                    publicationForms: [
                        {
                            publicationId: noticeId,
                            status: PublicationFormStatus.ReadyToSubmit,
                        },
                    ],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("complete");
            });

            it("returns locked for the step of a published original", () => {
                // Arrange
                const input = publishedOriginal();

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("locked");
            });
        });

        describe("opening decision", () => {
            it("returns inProgress for an unsigned decision of a draft original", () => {
                // Arrange
                const input = draftOriginal({ isOpeningDecisionSigned: false });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.openingDecision).toBe("inProgress");
            });

            it("returns complete for a signed decision of a draft original", () => {
                // Arrange
                const input = draftOriginal({ isOpeningDecisionSigned: true });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.openingDecision).toBe("complete");
            });

            it.each(nonDraftStatuses)(
                "returns locked for an original in %s",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status);

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.openingDecision).toBe("locked");
                },
            );

            it.each([true, false])(
                "returns locked inside an amendment workspace when signed is %s",
                (isSigned) => {
                    // Arrange
                    const input = draftAmendment({
                        isOpeningDecisionSigned: isSigned,
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.openingDecision).toBe("locked");
                },
            );
        });

        describe("amendment decisions", () => {
            it("returns inProgress for the decision being prepared while unsigned", () => {
                // Arrange
                const input = draftAmendment();

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.amendmentDecisionsById[preparedDecisionId]).toBe(
                    "inProgress",
                );
            });

            it("returns complete for the decision being prepared once signed", () => {
                // Arrange
                const input = draftAmendment({
                    amendmentDecisions: [
                        {
                            id: preparedDecisionId,
                            isBeingPrepared: true,
                            isSigned: true,
                        },
                    ],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.amendmentDecisionsById[preparedDecisionId]).toBe(
                    "complete",
                );
            });

            it.each([true, false])(
                "returns locked for an applied decision when signed is %s",
                (isSigned) => {
                    // Arrange
                    const input = publishedOriginal(ProcedureStatus.Open, {
                        amendmentDecisions: [
                            {
                                id: appliedDecisionId,
                                isBeingPrepared: false,
                                isSigned,
                            },
                        ],
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(
                        result.amendmentDecisionsById[appliedDecisionId],
                    ).toBe("locked");
                },
            );
        });

        describe("concessionaire selection decision", () => {
            it("returns null while no decision exists", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open);

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.concessionaireSelectionDecisionsById).toEqual({});
            });

            it("returns inProgress for an unsigned decision", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [firstRanked(false)],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(
                    result.concessionaireSelectionDecisionsById[
                        firstRankedDecisionId
                    ],
                ).toBe("inProgress");
            });

            it("returns complete for a signed decision while the procedure is open", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [firstRanked(true)],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(
                    result.concessionaireSelectionDecisionsById[
                        firstRankedDecisionId
                    ],
                ).toBe("complete");
            });

            it.each([ProcedureStatus.Completed, ProcedureStatus.Terminated])(
                "returns locked for a signed decision once the procedure is %s",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status, {
                        concessionaireSelectionDecisions: [firstRanked(true)],
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(
                        result.concessionaireSelectionDecisionsById[
                            firstRankedDecisionId
                        ],
                    ).toBe("locked");
                },
            );

            it("keeps the pencil on an unsigned decision of a terminated procedure", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Terminated, {
                    concessionaireSelectionDecisions: [firstRanked(false)],
                    terminationDecision: { isSigned: true },
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(
                    result.concessionaireSelectionDecisionsById[
                        firstRankedDecisionId
                    ],
                ).toBe("inProgress");
            });
        });

        describe("second-place selection decision", () => {
            it("returns a state per decision, keyed by decision id", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [
                        firstRanked(true),
                        secondRanked(false),
                    ],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.concessionaireSelectionDecisionsById).toEqual({
                    [firstRankedDecisionId]: "complete",
                    [secondRankedDecisionId]: "inProgress",
                });
            });

            it("returns inProgress for the decisions step while the second-place decision is unsigned", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [
                        firstRanked(true),
                        secondRanked(false),
                    ],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.decisions).toBe("inProgress");
            });
        });

        describe("termination decision", () => {
            it("returns null while no decision exists", () => {
                // Arrange
                const input = publishedOriginal();

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.terminationDecision).toBeNull();
            });

            it("returns inProgress for an unsigned decision", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open, {
                    terminationDecision: { isSigned: false },
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.terminationDecision).toBe("inProgress");
            });

            it("returns complete for a signed decision while the procedure is not terminated", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open, {
                    terminationDecision: { isSigned: true },
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.terminationDecision).toBe("complete");
            });

            it("returns locked for a signed decision once the procedure is terminated", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Terminated, {
                    terminationDecision: { isSigned: true },
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.terminationDecision).toBe("locked");
            });
        });

        describe("decisions step", () => {
            it("returns locked for an open original without a concessionaire selection decision", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open);

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.decisions).toBe("locked");
            });

            it("returns complete for an open original with a signed concessionaire selection decision", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [firstRanked(true)],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.decisions).toBe("complete");
            });

            it("returns inProgress for a draft original with an unsigned opening decision", () => {
                // Arrange
                const input = draftOriginal({ isOpeningDecisionSigned: false });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.decisions).toBe("inProgress");
            });

            it("returns complete for a draft original with a signed opening decision", () => {
                // Arrange
                const input = draftOriginal({ isOpeningDecisionSigned: true });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.decisions).toBe("complete");
            });

            it("returns locked for an open original with only superseded decisions", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open, {
                    amendmentDecisions: [
                        {
                            id: appliedDecisionId,
                            isBeingPrepared: false,
                            isSigned: true,
                        },
                    ],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.decisions).toBe("locked");
            });

            it("returns inProgress for an amendment whose decision is unsigned", () => {
                // Arrange
                const input = draftAmendment();

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.decisions).toBe("inProgress");
            });

            it("returns complete for an amendment whose decision is signed", () => {
                // Arrange
                const input = draftAmendment({
                    amendmentDecisions: [
                        {
                            id: appliedDecisionId,
                            isBeingPrepared: false,
                            isSigned: true,
                        },
                        {
                            id: preparedDecisionId,
                            isBeingPrepared: true,
                            isSigned: true,
                        },
                    ],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.decisions).toBe("complete");
            });

            it("returns locked for a completed procedure", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Completed, {
                    concessionaireSelectionDecisions: [firstRanked(true)],
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.decisions).toBe("locked");
            });

            it("returns locked for a terminated procedure", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Terminated, {
                    terminationDecision: { isSigned: true },
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.decisions).toBe("locked");
            });
        });

        describe("documents", () => {
            it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
                "returns locked for an original in %s with an active amendment",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status, {
                        areDocumentsLockedByAmendment: true,
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.documents).toBe("locked");
                },
            );

            it("returns complete for a draft with both required types present", () => {
                // Arrange
                const input = draftOriginal({ areDocumentsComplete: true });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.documents).toBe("complete");
            });

            it("returns complete for a draft amendment with both required types present", () => {
                // Arrange
                const input = draftAmendment({ areDocumentsComplete: true });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.documents).toBe("complete");
            });

            it("returns inProgress for a draft missing a required type", () => {
                // Arrange
                const input = draftOriginal({ areDocumentsComplete: false });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.documents).toBe("inProgress");
            });

            it.each(nonDraftStatuses)(
                "returns inProgress for a procedure in %s without an amendment",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status, {
                        areDocumentsComplete: true,
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.documents).toBe("inProgress");
                },
            );
        });

        describe("complaints", () => {
            it.each([
                ProcedureStatus.PendingPublication,
                ProcedureStatus.Open,
                ProcedureStatus.Suspended,
            ])(
                "returns inProgress for a running procedure in %s even with only published complaints",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status, {
                        complaints: {
                            hasLiveComplaint: false,
                            hasPublishedComplaint: true,
                        },
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.complaints).toBe("inProgress");
                },
            );

            it.each([ProcedureStatus.Completed, ProcedureStatus.Terminated])(
                "returns null for an ended procedure in %s without complaints",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status);

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.complaints).toBeNull();
                },
            );

            it.each([ProcedureStatus.Completed, ProcedureStatus.Terminated])(
                "returns locked for an ended procedure in %s whose complaints are all published",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status, {
                        complaints: {
                            hasLiveComplaint: false,
                            hasPublishedComplaint: true,
                        },
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.complaints).toBe("locked");
                },
            );

            it.each([ProcedureStatus.Completed, ProcedureStatus.Terminated])(
                "returns inProgress for an ended procedure in %s with an unfinished complaint",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status, {
                        complaints: {
                            hasLiveComplaint: true,
                            hasPublishedComplaint: true,
                        },
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.complaints).toBe("inProgress");
                },
            );
        });

        describe("publication", () => {
            it("returns inProgress while the notice awaits its Държавен вестник issue", () => {
                // Arrange
                const input = publishedOriginal(
                    ProcedureStatus.PendingPublication,
                    { isAwaitingGazetteConfirmation: true },
                );

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.publication).toBe("inProgress");
            });

            it.each([
                ProcedureStatus.Draft,
                ProcedureStatus.PendingPublication,
                ProcedureStatus.Open,
                ProcedureStatus.Terminated,
            ])(
                "returns null for a procedure in %s that awaits no confirmation",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status);

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.publication).toBeNull();
                },
            );
        });

        describe("management", () => {
            it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
                "returns inProgress for an original in %s with nothing signed, since it can be suspended or resumed",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status, {
                        concessionaireSelectionDecisions: [firstRanked(false)],
                        terminationDecision: { isSigned: false },
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.management).toBe("inProgress");
                },
            );

            it.each([ProcedureStatus.Completed, ProcedureStatus.Terminated])(
                "returns null for an ended procedure in %s whatever is signed",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status, {
                        concessionaireSelectionDecisions: [firstRanked(true)],
                        terminationDecision: { isSigned: true },
                    });

                    // Act
                    const result = resolveProcedureStepCompletion(input);

                    // Assert
                    expect(result.management).toBeNull();
                },
            );

            it("returns null for a migrated original awaiting enrichment", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open, {
                    isAwaitingEnrichment: true,
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.management).toBeNull();
            });

            it("returns null for an amendment", () => {
                // Arrange
                const input = draftAmendment({
                    procedureStatus: ProcedureStatus.Open,
                    concessionaireSelectionDecisions: [firstRanked(true)],
                    terminationDecision: { isSigned: true },
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.management).toBeNull();
            });
        });

        describe("batch", () => {
            it("returns null for a procedure that is in no registry file yet", () => {
                // Arrange
                const input = draftOriginal({ batch: null });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.batch).toBeNull();
            });

            it("returns null for an open file while a procedure in it still runs", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Open, {
                    batch: {
                        status: ProcedureBatchStatus.Open,
                        isClosable: false,
                    },
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.batch).toBeNull();
            });

            it("returns inProgress for an open file whose procedures have all ended", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Terminated, {
                    batch: {
                        status: ProcedureBatchStatus.Open,
                        isClosable: true,
                    },
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.batch).toBe("inProgress");
            });

            it("returns locked for a closed file", () => {
                // Arrange
                const input = publishedOriginal(ProcedureStatus.Completed, {
                    batch: {
                        status: ProcedureBatchStatus.Closed,
                        isClosable: true,
                    },
                });

                // Act
                const result = resolveProcedureStepCompletion(input);

                // Assert
                expect(result.batch).toBe("locked");
            });
        });
    });
});
