import { describe, expect, it } from "vitest";

import { ConcessionStatus } from "../../../concession/domain/concession-status";
import {
    type ConcessionManagementCard,
    type ConcessionManagementRulesInput,
    isExecutableConcessionManagementCard,
    resolveConcessionManagementView,
} from "../../application/get-concession-management-view/concession-management-rules";

const amendmentId = "amendment-1";
const terminatedOn = new Date("2026-09-30T00:00:00.000Z");

const draftAmendment = {
    existingAmendmentId: amendmentId,
    existingAmendmentIsPendingPublication: false,
};
const pendingAmendment = {
    existingAmendmentId: amendmentId,
    existingAmendmentIsPendingPublication: true,
};

const cardlessStatuses = [
    ConcessionStatus.Draft,
    ConcessionStatus.PendingPublication,
    ConcessionStatus.Terminated,
] as const;

function original(
    status: ConcessionStatus,
    overrides: Partial<ConcessionManagementRulesInput> = {},
): ConcessionManagementRulesInput {
    return {
        status,
        isAmendment: false,
        isAwaitingEnrichment: false,
        terminatedOn: null,
        amendment: {
            existingAmendmentId: null,
            existingAmendmentIsPendingPublication: false,
        },
        hasTerminationDocument: false,
        ...overrides,
    };
}

function cardKinds(input: ConcessionManagementRulesInput) {
    return resolveConcessionManagementView(input).cards.map(
        (card) => card.kind,
    );
}

function findCard<TKind extends ConcessionManagementCard["kind"]>(
    input: ConcessionManagementRulesInput,
    kind: TKind,
): Extract<ConcessionManagementCard, { kind: TKind }> {
    const card = resolveConcessionManagementView(input).cards.find(
        (candidate) => candidate.kind === kind,
    );
    if (!card) {
        throw new Error(`Expected a ${kind} card.`);
    }

    return card as Extract<ConcessionManagementCard, { kind: TKind }>;
}

describe("resolveConcessionManagementView", () => {
    describe("success", () => {
        describe("cards per stage", () => {
            it("offers termination and the amendment while the concession is in force", () => {
                // Arrange
                const input = original(ConcessionStatus.Open);

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual(["amendment", "terminate"]);
            });

            it.each(cardlessStatuses)(
                "returns no cards for an original in %s",
                (status) => {
                    // Arrange
                    const input = original(status, {
                        hasTerminationDocument: true,
                    });

                    // Act
                    const kinds = cardKinds(input);

                    // Assert
                    expect(kinds).toEqual([]);
                },
            );

            it("returns no cards for an amendment", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, {
                    isAmendment: true,
                    hasTerminationDocument: true,
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual([]);
            });
        });

        describe("isAwaitingEnrichment", () => {
            it("keeps every card and returns true while a migrated concession awaits enrichment", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, {
                    isAwaitingEnrichment: true,
                    hasTerminationDocument: true,
                });

                // Act
                const view = resolveConcessionManagementView(input);

                // Assert
                expect(view.cards.map((card) => card.kind)).toEqual(
                    resolveConcessionManagementView({
                        ...input,
                        isAwaitingEnrichment: false,
                    }).cards.map((card) => card.kind),
                );
                expect(view.isAwaitingEnrichment).toBe(true);
            });

            it("returns false for a concession not awaiting enrichment", () => {
                // Arrange
                const input = original(ConcessionStatus.Open);

                // Act
                const view = resolveConcessionManagementView(input);

                // Assert
                expect(view.isAwaitingEnrichment).toBe(false);
            });
        });

        describe("terminate card", () => {
            it("reports the missing termination document", () => {
                // Arrange
                const input = original(ConcessionStatus.Open);

                // Act
                const card = findCard(input, "terminate");

                // Assert
                expect(card.state).toEqual({ kind: "missingDocument" });
                expect(isExecutableConcessionManagementCard(card)).toBe(false);
            });

            it("is executable once a termination document is attached", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, {
                    hasTerminationDocument: true,
                });

                // Act
                const card = findCard(input, "terminate");

                // Assert
                expect(card.state).toEqual({ kind: "ready" });
                expect(isExecutableConcessionManagementCard(card)).toBe(true);
            });

            it("is blocked by a draft amendment and links it", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, {
                    amendment: draftAmendment,
                });

                // Act
                const card = findCard(input, "terminate");

                // Assert
                expect(card.state).toEqual({
                    kind: "blockedByAmendment",
                    amendmentId,
                    isPendingPublication: false,
                });
                expect(isExecutableConcessionManagementCard(card)).toBe(false);
            });

            it("is blocked by an amendment that is being published", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, {
                    amendment: pendingAmendment,
                });

                // Act
                const card = findCard(input, "terminate");

                // Assert
                expect(card.state).toEqual({
                    kind: "blockedByAmendment",
                    amendmentId,
                    isPendingPublication: true,
                });
            });

            it("lets the amendment block take precedence over an attached termination document", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, {
                    amendment: draftAmendment,
                    hasTerminationDocument: true,
                });

                // Act
                const card = findCard(input, "terminate");

                // Assert
                expect(card.state.kind).toBe("blockedByAmendment");
            });
        });

        describe("amendment card", () => {
            it("offers to create one while none exists", () => {
                // Arrange
                const input = original(ConcessionStatus.Open);

                // Act
                const card = findCard(input, "amendment");

                // Assert
                expect(card.state).toEqual({ kind: "none" });
                expect(isExecutableConcessionManagementCard(card)).toBe(true);
            });

            it("links the draft amendment that already exists", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, {
                    amendment: draftAmendment,
                });

                // Act
                const card = findCard(input, "amendment");

                // Assert
                expect(card.state).toEqual({ kind: "draft", amendmentId });
                expect(isExecutableConcessionManagementCard(card)).toBe(false);
            });

            it("reports an amendment that is being published", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, {
                    amendment: pendingAmendment,
                });

                // Act
                const card = findCard(input, "amendment");

                // Assert
                expect(card.state).toEqual({ kind: "pendingPublication" });
                expect(isExecutableConcessionManagementCard(card)).toBe(false);
            });
        });

        describe("ordering", () => {
            it("lifts the amendment above the termination guidance while no document is attached", () => {
                // Arrange
                const input = original(ConcessionStatus.Open);

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual(["amendment", "terminate"]);
            });

            it("keeps the base order when both cards are executable", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, {
                    hasTerminationDocument: true,
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual(["terminate", "amendment"]);
            });

            it("keeps the base order when every card is guidance", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, {
                    amendment: draftAmendment,
                    hasTerminationDocument: true,
                });

                // Act
                const kinds = cardKinds(input);

                // Assert
                expect(kinds).toEqual(["terminate", "amendment"]);
            });
        });

        describe("lead", () => {
            it("names the stage of a concession in force without a termination date", () => {
                // Arrange
                const input = original(ConcessionStatus.Open, { terminatedOn });

                // Act
                const view = resolveConcessionManagementView(input);

                // Assert
                expect(view.stage).toBe(ConcessionStatus.Open);
                expect(view.isFinal).toBe(false);
                expect(view.terminatedOn).toBeNull();
            });

            it("marks a terminated concession as final and surfaces the day it ended", () => {
                // Arrange
                const input = original(ConcessionStatus.Terminated, {
                    terminatedOn,
                });

                // Act
                const view = resolveConcessionManagementView(input);

                // Assert
                expect(view.isFinal).toBe(true);
                expect(view.terminatedOn).toEqual(terminatedOn);
            });

            it("leaves the termination date empty when a terminated concession carries none", () => {
                // Arrange
                const input = original(ConcessionStatus.Terminated);

                // Act
                const view = resolveConcessionManagementView(input);

                // Assert
                expect(view.isFinal).toBe(true);
                expect(view.terminatedOn).toBeNull();
            });

            it.each([
                ConcessionStatus.Draft,
                ConcessionStatus.PendingPublication,
            ])("does not mark %s as final", (status) => {
                // Arrange
                const input = original(status);

                // Act
                const view = resolveConcessionManagementView(input);

                // Assert
                expect(view.isFinal).toBe(false);
            });
        });
    });
});
