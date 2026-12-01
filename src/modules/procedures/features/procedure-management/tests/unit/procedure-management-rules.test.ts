import { describe, expect, it } from "vitest";

import { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-status";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { TerminationDecisionStatus } from "../../../termination-decision/domain/termination-decision-status";
import {
    isExecutableProcedureManagementCard,
    type ProcedureManagementCard,
    type ProcedureManagementRulesInput,
    resolveProcedureManagementView,
} from "../../application/get-procedure-management-view/procedure-management-rules";

const now = new Date("2026-09-16T10:00:00.000Z");
const futureDeadline = new Date("2026-10-01T10:00:00.000Z");
const pastDeadline = new Date("2026-09-16T09:59:00.000Z");
const amendmentId = "amendment-1";

const firstRankedDecisionId = "selection-decision-first";
const secondRankedDecisionId = "selection-decision-second";

const signedSelection = {
    id: firstRankedDecisionId,
    kind: ConcessionaireSelectionDecisionKind.FirstRanked,
    status: ConcessionaireSelectionDecisionStatus.Signed,
    isSigned: true,
};
const unsignedSelection = {
    id: firstRankedDecisionId,
    kind: ConcessionaireSelectionDecisionKind.FirstRanked,
    status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
    isSigned: false,
};
const signedSecondRankSelection = {
    id: secondRankedDecisionId,
    kind: ConcessionaireSelectionDecisionKind.SecondRanked,
    status: ConcessionaireSelectionDecisionStatus.Signed,
    isSigned: true,
};
const unsignedSecondRankSelection = {
    id: secondRankedDecisionId,
    kind: ConcessionaireSelectionDecisionKind.SecondRanked,
    status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
    isSigned: false,
};
const signedTermination = {
    status: TerminationDecisionStatus.Signed,
    isSigned: true,
    createsRepeatProcedure: false,
};
const unsignedTermination = {
    status: TerminationDecisionStatus.Approved,
    isSigned: false,
    createsRepeatProcedure: false,
};

const terminableStatuses = [
    ProcedureStatus.Open,
    ProcedureStatus.Suspended,
] as const;

const endedStatuses = [
    ProcedureStatus.Completed,
    ProcedureStatus.Terminated,
] as const;

function original(
    status: ProcedureStatus,
    overrides: Partial<ProcedureManagementRulesInput> = {},
): ProcedureManagementRulesInput {
    return {
        status,
        isAmendment: false,
        isAwaitingEnrichment: false,
        submissionDeadline: null,
        now,
        amendment: {
            existingAmendmentId: null,
            existingAmendmentIsPendingPublication: false,
        },
        concessionaireSelectionDecisions: [],
        terminationDecision: null,
        complaints: { hasLiveComplaint: false },
        ...overrides,
    };
}

function cardKinds(input: ProcedureManagementRulesInput) {
    return resolveProcedureManagementView(input).cards.map((card) => card.kind);
}

function findCard<TKind extends ProcedureManagementCard["kind"]>(
    input: ProcedureManagementRulesInput,
    kind: TKind,
): Extract<ProcedureManagementCard, { kind: TKind }> {
    const card = resolveProcedureManagementView(input).cards.find(
        (candidate) => candidate.kind === kind,
    );
    if (!card) {
        throw new Error(`Expected a ${kind} card.`);
    }

    return card as Extract<ProcedureManagementCard, { kind: TKind }>;
}

describe("resolveProcedureManagementView", () => {
    describe("success", () => {
        describe("cards per stage", () => {
            it("offers suspension and the amendment, then completion and termination guidance, while open", () => {
                // Arrange
                const input = original(ProcedureStatus.Open);

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual([
                    "suspend",
                    "amendment",
                    "complete",
                    "terminate",
                ]);
            });

            it("offers the resume and the amendment, then termination guidance, while suspended", () => {
                // Arrange
                const input = original(ProcedureStatus.Suspended);

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual(["resume", "amendment", "terminate"]);
            });

            it.each(endedStatuses)(
                "returns no cards for an ended procedure in %s",
                (status) => {
                    // Arrange
                    const input = original(status, {
                        concessionaireSelectionDecisions: [signedSelection],
                        terminationDecision: signedTermination,
                    });

                    // Act
                    const kinds = cardKinds(input);

                    // Assert
                    expect(kinds).toEqual([]);
                },
            );

            it.each([
                ProcedureStatus.Draft,
                ProcedureStatus.PendingPublication,
            ])("returns no cards before publication in %s", (status) => {
                // Arrange
                const input = original(status);

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual([]);
            });

            it("returns no cards for an amendment", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    isAmendment: true,
                    terminationDecision: signedTermination,
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual([]);
            });
        });

        describe("complete card", () => {
            it("reports a missing decision", () => {
                // Arrange
                const input = original(ProcedureStatus.Open);

                // Act
                const card = findCard(input, "complete");

                // Assert
                expect(card.decision).toEqual({ kind: "missing" });
                expect(isExecutableProcedureManagementCard(card)).toBe(false);
            });

            it("reports an unsigned decision with its status", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [unsignedSelection],
                });

                // Act
                const card = findCard(input, "complete");

                // Assert
                expect(card.decision).toEqual({
                    kind: "unsigned",
                    decisionStatus: unsignedSelection.status,
                });
                expect(isExecutableProcedureManagementCard(card)).toBe(false);
            });

            it("reports a signed decision as executable", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [signedSelection],
                });

                // Act
                const card = findCard(input, "complete");

                // Assert
                expect(card.decision).toEqual({ kind: "signed" });
                expect(isExecutableProcedureManagementCard(card)).toBe(true);
            });

            it("is absent while suspended even with a signed decision", () => {
                // Arrange
                const input = original(ProcedureStatus.Suspended, {
                    concessionaireSelectionDecisions: [signedSelection],
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).not.toContain("complete");
            });

            it("links to the decision that is still waiting to be signed", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [unsignedSelection],
                });

                // Act
                const card = findCard(input, "complete");

                // Assert
                expect(card.decisionId).toBe(firstRankedDecisionId);
            });

            it("keeps reading the signed award while the second-place decision is unsigned", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [
                        signedSelection,
                        unsignedSecondRankSelection,
                    ],
                });

                // Act
                const card = findCard(input, "complete");

                // Assert
                expect(card.decision).toEqual({ kind: "signed" });
                expect(card.decisionId).toBe(firstRankedDecisionId);
                expect(isExecutableProcedureManagementCard(card)).toBe(true);
            });

            it("becomes executable again once the second-place decision is signed", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [
                        signedSelection,
                        signedSecondRankSelection,
                    ],
                });

                // Act
                const card = findCard(input, "complete");

                // Assert
                expect(card.decision).toEqual({ kind: "signed" });
                expect(card.decisionId).toBe(secondRankedDecisionId);
                expect(isExecutableProcedureManagementCard(card)).toBe(true);
            });

            it("warns that completing now closes off the second-place route", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [signedSelection],
                });

                // Act
                const card = findCard(input, "complete");

                // Assert
                expect(card.showsSecondPlaceHint).toBe(true);
            });

            it("drops the second-place warning once that decision exists", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [
                        signedSelection,
                        signedSecondRankSelection,
                    ],
                });

                // Act
                const card = findCard(input, "complete");

                // Assert
                expect(card.showsSecondPlaceHint).toBe(false);
            });
        });

        describe("second-place selection card", () => {
            it("is offered once the award decision is signed", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [signedSelection],
                });

                // Act
                const card = findCard(input, "secondPlaceSelection");

                // Assert
                expect(isExecutableProcedureManagementCard(card)).toBe(false);
            });

            it("is absent while the award decision is unsigned", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [unsignedSelection],
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).not.toContain("secondPlaceSelection");
            });

            it("is absent once a second-place decision exists", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [
                        signedSelection,
                        unsignedSecondRankSelection,
                    ],
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).not.toContain("secondPlaceSelection");
            });

            it("is absent while suspended even with a signed award decision", () => {
                // Arrange
                const input = original(ProcedureStatus.Suspended, {
                    concessionaireSelectionDecisions: [signedSelection],
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).not.toContain("secondPlaceSelection");
            });
        });

        describe("terminate card", () => {
            it.each(terminableStatuses)(
                "reports a missing decision in %s",
                (status) => {
                    // Arrange
                    const input = original(status);

                    // Act
                    const card = findCard(input, "terminate");

                    // Assert
                    expect(card.decision).toEqual({ kind: "missing" });
                    expect(card.createsRepeatProcedure).toBe(false);
                },
            );

            it.each(terminableStatuses)(
                "reports an unsigned decision with its status in %s",
                (status) => {
                    // Arrange
                    const input = original(status, {
                        terminationDecision: unsignedTermination,
                    });

                    // Act
                    const card = findCard(input, "terminate");

                    // Assert
                    expect(card.decision).toEqual({
                        kind: "unsigned",
                        decisionStatus: unsignedTermination.status,
                    });
                },
            );

            it.each(terminableStatuses)(
                "reports a signed decision as executable in %s",
                (status) => {
                    // Arrange
                    const input = original(status, {
                        terminationDecision: signedTermination,
                    });

                    // Act
                    const card = findCard(input, "terminate");

                    // Assert
                    expect(card.decision).toEqual({ kind: "signed" });
                    expect(isExecutableProcedureManagementCard(card)).toBe(
                        true,
                    );
                },
            );

            it("offers no termination card for a procedure in a status that cannot be terminated", () => {
                // Arrange
                const input = original(ProcedureStatus.Completed, {
                    terminationDecision: signedTermination,
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).not.toContain("terminate");
            });

            it("carries the repeat flag of a terminate-and-repeat decision", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    terminationDecision: {
                        ...signedTermination,
                        createsRepeatProcedure: true,
                    },
                });

                // Act
                const card = findCard(input, "terminate");

                // Assert
                expect(card.createsRepeatProcedure).toBe(true);
            });
        });

        describe("amendment card", () => {
            it("offers to create one while none exists", () => {
                // Arrange
                const input = original(ProcedureStatus.Open);

                // Act
                const card = findCard(input, "amendment");

                // Assert
                expect(card.amendment).toEqual({ kind: "none" });
                expect(isExecutableProcedureManagementCard(card)).toBe(true);
            });

            it("links the draft amendment that already exists", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    amendment: {
                        existingAmendmentId: amendmentId,
                        existingAmendmentIsPendingPublication: false,
                    },
                });

                // Act
                const card = findCard(input, "amendment");

                // Assert
                expect(card.amendment).toEqual({ kind: "draft", amendmentId });
                expect(isExecutableProcedureManagementCard(card)).toBe(false);
            });

            it("reports an amendment that is being published", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    amendment: {
                        existingAmendmentId: amendmentId,
                        existingAmendmentIsPendingPublication: true,
                    },
                });

                // Act
                const card = findCard(input, "amendment");

                // Assert
                expect(card.amendment).toEqual({ kind: "pendingPublication" });
                expect(isExecutableProcedureManagementCard(card)).toBe(false);
            });

            it("is offered next to a signed award decision", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    submissionDeadline: pastDeadline,
                    concessionaireSelectionDecisions: [signedSelection],
                });

                // Act
                const card = findCard(input, "amendment");

                // Assert
                expect(card.amendment).toEqual({ kind: "none" });
            });

            it.each(endedStatuses)(
                "is absent once the procedure is %s",
                (status) => {
                    // Arrange
                    const input = original(status);

                    // Act
                    const kinds = cardKinds(input);

                    // Assert
                    expect(kinds).not.toContain("amendment");
                },
            );
        });

        describe("suspend card", () => {
            it("is executable while open", () => {
                // Arrange
                const input = original(ProcedureStatus.Open);

                // Act
                const card = findCard(input, "suspend");

                // Assert
                expect(isExecutableProcedureManagementCard(card)).toBe(true);
            });

            it.each([ProcedureStatus.Suspended, ...endedStatuses])(
                "is absent in %s",
                (status) => {
                    // Arrange
                    const input = original(status);

                    // Act
                    const kinds = cardKinds(input);

                    // Assert
                    expect(kinds).not.toContain("suspend");
                },
            );
        });

        describe("resume card", () => {
            it("is executable and predicts a new amendment while none exists", () => {
                // Arrange
                const input = original(ProcedureStatus.Suspended);

                // Act
                const card = findCard(input, "resume");

                // Assert
                expect(card.amendment).toEqual({ kind: "none" });
                expect(isExecutableProcedureManagementCard(card)).toBe(true);
            });

            it("predicts reusing the draft amendment", () => {
                // Arrange
                const input = original(ProcedureStatus.Suspended, {
                    amendment: {
                        existingAmendmentId: amendmentId,
                        existingAmendmentIsPendingPublication: false,
                    },
                });

                // Act
                const card = findCard(input, "resume");

                // Assert
                expect(card.amendment).toEqual({
                    kind: "draft",
                    amendmentId,
                });
                expect(isExecutableProcedureManagementCard(card)).toBe(true);
            });

            it("predicts no amendment while one is being published", () => {
                // Arrange
                const input = original(ProcedureStatus.Suspended, {
                    amendment: {
                        existingAmendmentId: amendmentId,
                        existingAmendmentIsPendingPublication: true,
                    },
                });

                // Act
                const card = findCard(input, "resume");

                // Assert
                expect(card.amendment).toEqual({ kind: "pendingPublication" });
            });

            it.each([ProcedureStatus.Open, ...endedStatuses])(
                "is absent in %s",
                (status) => {
                    // Arrange
                    const input = original(status);

                    // Act
                    const kinds = cardKinds(input);

                    // Assert
                    expect(kinds).not.toContain("resume");
                },
            );
        });

        describe("ordering", () => {
            it("keeps the base order when both decisions are signed", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [signedSelection],
                    terminationDecision: signedTermination,
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual([
                    "complete",
                    "terminate",
                    "suspend",
                    "amendment",
                    "secondPlaceSelection",
                ]);
            });

            it("lifts the signed termination, the suspension and the amendment above the completion guidance", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    concessionaireSelectionDecisions: [unsignedSelection],
                    terminationDecision: signedTermination,
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual([
                    "terminate",
                    "suspend",
                    "amendment",
                    "complete",
                ]);
            });

            it("keeps the base order when the termination is signed and an amendment can be created", () => {
                // Arrange
                const input = original(ProcedureStatus.Suspended, {
                    terminationDecision: signedTermination,
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual(["terminate", "resume", "amendment"]);
            });

            it("lifts the resume above the guidance cards", () => {
                // Arrange
                const input = original(ProcedureStatus.Suspended, {
                    amendment: {
                        existingAmendmentId: amendmentId,
                        existingAmendmentIsPendingPublication: false,
                    },
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual(["resume", "terminate", "amendment"]);
            });
        });

        describe("isAwaitingEnrichment", () => {
            it("keeps every card and returns true while a migrated procedure awaits enrichment", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    isAwaitingEnrichment: true,
                    concessionaireSelectionDecisions: [signedSelection],
                    terminationDecision: signedTermination,
                });

                // Act
                const view = resolveProcedureManagementView(input);

                // Assert
                expect(view.cards.map((card) => card.kind)).toEqual(
                    resolveProcedureManagementView({
                        ...input,
                        isAwaitingEnrichment: false,
                    }).cards.map((card) => card.kind),
                );
                expect(view.isAwaitingEnrichment).toBe(true);
                expect(view.hasExecutableAction).toBe(false);
            });

            it("returns false for a procedure not awaiting enrichment", () => {
                // Arrange
                const input = original(ProcedureStatus.Open);

                // Act
                const view = resolveProcedureManagementView(input);

                // Assert
                expect(view.isAwaitingEnrichment).toBe(false);
            });
        });

        describe("hasExecutableAction", () => {
            it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
                "returns true in %s with nothing signed, since suspend or resume is always possible",
                (status) => {
                    // Arrange
                    const input = original(status);

                    // Act
                    const view = resolveProcedureManagementView(input);

                    // Assert
                    expect(view.hasExecutableAction).toBe(true);
                },
            );

            it.each(endedStatuses)(
                "returns false once the procedure is %s",
                (status) => {
                    // Arrange
                    const input = original(status, {
                        terminationDecision: signedTermination,
                    });

                    // Act
                    const view = resolveProcedureManagementView(input);

                    // Assert
                    expect(view.hasExecutableAction).toBe(false);
                },
            );

            it("returns false for an amendment", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    isAmendment: true,
                });

                // Act
                const view = resolveProcedureManagementView(input);

                // Assert
                expect(view.hasExecutableAction).toBe(false);
            });
        });

        describe("lead", () => {
            it("names the stage and a deadline still ahead while open", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    submissionDeadline: futureDeadline,
                });

                // Act
                const view = resolveProcedureManagementView(input);

                // Assert
                expect(view.stage).toBe(ProcedureStatus.Open);
                expect(view.isFinal).toBe(false);
                expect(view.submissionDeadline).toEqual({
                    date: futureDeadline,
                    hasPassed: false,
                });
            });

            it("reports a deadline that has passed", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    submissionDeadline: pastDeadline,
                });

                // Act
                const view = resolveProcedureManagementView(input);

                // Assert
                expect(view.submissionDeadline).toEqual({
                    date: pastDeadline,
                    hasPassed: true,
                });
            });

            it("reports the deadline of a suspended procedure", () => {
                // Arrange
                const input = original(ProcedureStatus.Suspended, {
                    submissionDeadline: pastDeadline,
                });

                // Act
                const view = resolveProcedureManagementView(input);

                // Assert
                expect(view.submissionDeadline).toEqual({
                    date: pastDeadline,
                    hasPassed: true,
                });
            });

            it.each(endedStatuses)(
                "omits the deadline once the procedure is %s",
                (status) => {
                    // Arrange
                    const input = original(status, {
                        submissionDeadline: pastDeadline,
                    });

                    // Act
                    const view = resolveProcedureManagementView(input);

                    // Assert
                    expect(view.submissionDeadline).toBeNull();
                },
            );

            it.each(endedStatuses)(
                "marks %s as final and warns about a live complaint",
                (status) => {
                    // Arrange
                    const input = original(status, {
                        complaints: { hasLiveComplaint: true },
                    });

                    // Act
                    const view = resolveProcedureManagementView(input);

                    // Assert
                    expect(view.isFinal).toBe(true);
                    expect(view.showsLiveComplaintWarning).toBe(true);
                    expect(view.hasExecutableAction).toBe(false);
                },
            );

            it("does not warn about complaints on an ended procedure without a live one", () => {
                // Arrange
                const input = original(ProcedureStatus.Completed);

                // Act
                const view = resolveProcedureManagementView(input);

                // Assert
                expect(view.showsLiveComplaintWarning).toBe(false);
            });

            it("does not warn about a live complaint while the procedure still runs", () => {
                // Arrange
                const input = original(ProcedureStatus.Open, {
                    complaints: { hasLiveComplaint: true },
                });

                // Act
                const view = resolveProcedureManagementView(input);

                // Assert
                expect(view.showsLiveComplaintWarning).toBe(false);
            });
        });
    });
});
