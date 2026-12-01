import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PubliclyVisibleConcessionDto } from "@/modules/concessions";
import type { PubliclyVisibleProcedureDto } from "@/modules/procedures";
import type { SubscriberDigestRow } from "@/modules/subscriptions";
import { SubscriptionFilterType } from "@/modules/subscriptions";

const {
    executeInTransactionMock,
    findPubliclyVisibleConcessionsMock,
    findChangedPubliclyVisibleConcessionsMock,
    resolveConcedentOrganizationIdsForFilterMock,
    findPubliclyVisibleProceduresMock,
    findChangedPubliclyVisibleProceduresMock,
    getLastDigestRunWatermarkMock,
    listSubscriptionsForDigestMock,
    recordDigestRunCompletedMock,
    enqueueSubscriptionDigestEmailsMock,
} = vi.hoisted(() => ({
    executeInTransactionMock: vi.fn(),
    findPubliclyVisibleConcessionsMock: vi.fn(),
    findChangedPubliclyVisibleConcessionsMock: vi.fn(),
    resolveConcedentOrganizationIdsForFilterMock: vi.fn(),
    findPubliclyVisibleProceduresMock: vi.fn(),
    findChangedPubliclyVisibleProceduresMock: vi.fn(),
    getLastDigestRunWatermarkMock: vi.fn(),
    listSubscriptionsForDigestMock: vi.fn(),
    recordDigestRunCompletedMock: vi.fn(),
    enqueueSubscriptionDigestEmailsMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: executeInTransactionMock,
    }),
);

vi.mock("@/modules/concessions", () => ({
    findPubliclyVisibleConcessions: findPubliclyVisibleConcessionsMock,
    findChangedPubliclyVisibleConcessions:
        findChangedPubliclyVisibleConcessionsMock,
}));

vi.mock("@/modules/core", () => ({
    resolveConcedentOrganizationIdsForFilter:
        resolveConcedentOrganizationIdsForFilterMock,
}));

vi.mock("@/modules/procedures", () => ({
    findPubliclyVisibleProcedures: findPubliclyVisibleProceduresMock,
    findChangedPubliclyVisibleProcedures:
        findChangedPubliclyVisibleProceduresMock,
}));

vi.mock("@/modules/subscriptions", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/modules/subscriptions")>()),
    getLastDigestRunWatermark: getLastDigestRunWatermarkMock,
    listSubscriptionsForDigest: listSubscriptionsForDigestMock,
    recordDigestRunCompleted: recordDigestRunCompletedMock,
}));

vi.mock("../../subscription-digest-email-job", () => ({
    enqueueSubscriptionDigestEmails: enqueueSubscriptionDigestEmailsMock,
}));

import { runSubscriptionDigest } from "../../run-subscription-digest";

const asOf = new Date("2026-10-14T04:00:00.000Z");
const upperBound = new Date("2026-10-14T03:30:00.000Z");
const watermark = new Date("2026-10-13T04:00:00.000Z");

function buildSubscriber(
    emailSubscriptionId: string,
    filters: SubscriberDigestRow["filters"],
): SubscriberDigestRow {
    return {
        emailSubscriptionId,
        email: `${emailSubscriptionId}@example.test`,
        locale: "bg",
        filters,
    };
}

function buildProcedureDto(id: string): PubliclyVisibleProcedureDto {
    return { id } as unknown as PubliclyVisibleProcedureDto;
}

function buildConcessionDto(id: string): PubliclyVisibleConcessionDto {
    return { id } as unknown as PubliclyVisibleConcessionDto;
}

const fullProcedureCriteria = {
    concessionName: "Sunny Beach",
    concedentName: "Varna Municipality",
    concessionKinds: ["joint", "state"],
    procedureTypes: ["open"],
    subjectTypes: ["works"],
    isAboveEuropeanThreshold: true,
};

const emptyProcedureCriteria = {
    concessionName: null,
    concedentName: null,
    concessionKinds: ["joint"],
    procedureTypes: [],
    subjectTypes: [],
    isAboveEuropeanThreshold: null,
};

const fullConcessionCriteria = {
    concessionName: "Harbour",
    concessionaireName: "Harbour Ltd",
    concedentName: "Burgas Municipality",
    concessionKinds: ["joint", "municipal"],
    subjectTypes: ["services"],
    districtIds: ["district-1"],
    municipalityIds: ["municipality-1"],
    settlementIds: ["settlement-1"],
    isAboveEuropeanThreshold: false,
    hasRelatedProcedure: true,
};

const emptyConcessionCriteria = {
    concessionName: null,
    concessionaireName: null,
    concedentName: null,
    concessionKinds: [],
    subjectTypes: [],
    districtIds: [],
    municipalityIds: [],
    settlementIds: [],
    isAboveEuropeanThreshold: null,
    hasRelatedProcedure: null,
};

function procedureFilter(
    canonicalFilterKey: string,
    filter: unknown = fullProcedureCriteria,
): SubscriberDigestRow["filters"][number] {
    return {
        type: SubscriptionFilterType.NewProcedures,
        filter,
        canonicalFilterKey,
    };
}

function concessionFilter(
    canonicalFilterKey: string,
    filter: unknown = fullConcessionCriteria,
): SubscriberDigestRow["filters"][number] {
    return {
        type: SubscriptionFilterType.NewConcessions,
        filter,
        canonicalFilterKey,
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    executeInTransactionMock.mockImplementation(
        async (operation: () => Promise<unknown>) => operation(),
    );
    getLastDigestRunWatermarkMock.mockResolvedValue(watermark);
    listSubscriptionsForDigestMock.mockResolvedValue([]);
    recordDigestRunCompletedMock.mockResolvedValue(undefined);
    enqueueSubscriptionDigestEmailsMock.mockResolvedValue(undefined);
    resolveConcedentOrganizationIdsForFilterMock.mockResolvedValue(["org-1"]);
    findPubliclyVisibleProceduresMock.mockResolvedValue([]);
    findChangedPubliclyVisibleProceduresMock.mockResolvedValue([]);
    findPubliclyVisibleConcessionsMock.mockResolvedValue([]);
    findChangedPubliclyVisibleConcessionsMock.mockResolvedValue([]);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("runSubscriptionDigest", () => {
    describe("success", () => {
        it("records a completed run without enqueuing anything when no subscriber has a filter", async () => {
            // Arrange
            listSubscriptionsForDigestMock.mockResolvedValue([]);

            // Act
            const summary = await runSubscriptionDigest({ asOf });

            // Assert
            expect(summary).toEqual({ matchedEmails: 0 });
            expect(enqueueSubscriptionDigestEmailsMock).not.toHaveBeenCalled();
            expect(recordDigestRunCompletedMock).toHaveBeenCalledWith({
                id: expect.any(String),
                startedAt: asOf,
                completedAt: upperBound,
                matchedEmailCount: 0,
            });
        });

        it("sends a new-procedures match to every subscriber sharing the filter", async () => {
            // Arrange
            const match = buildProcedureDto("procedure-1");
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [procedureFilter("key-procedures")]),
                buildSubscriber("sub-2", [procedureFilter("key-procedures")]),
            ]);
            findPubliclyVisibleProceduresMock.mockResolvedValue([match]);

            // Act
            const summary = await runSubscriptionDigest({ asOf });

            // Assert
            expect(summary).toEqual({ matchedEmails: 2 });
            expect(
                resolveConcedentOrganizationIdsForFilterMock,
            ).toHaveBeenCalledWith({
                concedentName: fullProcedureCriteria.concedentName,
            });
            expect(
                resolveConcedentOrganizationIdsForFilterMock,
            ).toHaveBeenCalledWith({
                concedentTypes: ["state"],
            });
            expect(findPubliclyVisibleProceduresMock).toHaveBeenCalledWith({
                concessionName: fullProcedureCriteria.concessionName,
                procedureTypes: fullProcedureCriteria.procedureTypes,
                subjectTypes: fullProcedureCriteria.subjectTypes,
                isAboveEuropeanThreshold: true,
                concessionKinds: fullProcedureCriteria.concessionKinds,
                concedentNameMatchOrganizationIds: ["org-1"],
                concessionKindMatchOrganizationIds: ["org-1"],
                noticePublishedFrom: watermark,
                noticePublishedBefore: upperBound,
            });
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledWith([
                expect.objectContaining({
                    emailSubscriptionId: "sub-1",
                    to: "sub-1@example.test",
                    locale: "bg",
                    newProcedures: [match],
                    changedProcedures: [],
                    newConcessions: [],
                    changedConcessions: [],
                }),
                expect.objectContaining({
                    emailSubscriptionId: "sub-2",
                    to: "sub-2@example.test",
                    newProcedures: [match],
                }),
            ]);
        });

        it("omits the optional procedure criteria the saved filter leaves empty", async () => {
            // Arrange
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [
                    procedureFilter("key-empty", emptyProcedureCriteria),
                ]),
            ]);

            // Act
            await runSubscriptionDigest({ asOf });

            // Assert
            expect(
                resolveConcedentOrganizationIdsForFilterMock,
            ).not.toHaveBeenCalled();
            expect(findPubliclyVisibleProceduresMock).toHaveBeenCalledWith({
                concessionName: undefined,
                procedureTypes: undefined,
                subjectTypes: undefined,
                isAboveEuropeanThreshold: undefined,
                concessionKinds: ["joint"],
                concedentNameMatchOrganizationIds: undefined,
                concessionKindMatchOrganizationIds: undefined,
                noticePublishedFrom: watermark,
                noticePublishedBefore: upperBound,
            });
        });

        it("sends a new-concessions match with every criterion applied", async () => {
            // Arrange
            const match = buildConcessionDto("concession-1");
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [concessionFilter("key-concessions")]),
            ]);
            findPubliclyVisibleConcessionsMock.mockResolvedValue([match]);

            // Act
            await runSubscriptionDigest({ asOf });

            // Assert
            expect(
                resolveConcedentOrganizationIdsForFilterMock,
            ).toHaveBeenCalledWith({
                concedentName: fullConcessionCriteria.concedentName,
            });
            expect(
                resolveConcedentOrganizationIdsForFilterMock,
            ).toHaveBeenCalledWith({
                concedentTypes: ["municipal"],
            });
            expect(findPubliclyVisibleConcessionsMock).toHaveBeenCalledWith({
                concessionName: fullConcessionCriteria.concessionName,
                concessionaireName: fullConcessionCriteria.concessionaireName,
                subjectTypes: fullConcessionCriteria.subjectTypes,
                isAboveEuropeanThreshold: false,
                hasRelatedProcedure: true,
                districtIds: fullConcessionCriteria.districtIds,
                municipalityIds: fullConcessionCriteria.municipalityIds,
                settlementIds: fullConcessionCriteria.settlementIds,
                concessionKinds: fullConcessionCriteria.concessionKinds,
                concedentNameMatchOrganizationIds: ["org-1"],
                concessionKindMatchOrganizationIds: ["org-1"],
                noticePublishedFrom: watermark,
                noticePublishedBefore: upperBound,
            });
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledWith([
                expect.objectContaining({
                    emailSubscriptionId: "sub-1",
                    newConcessions: [match],
                }),
            ]);
        });

        it("omits the optional concession criteria the saved filter leaves empty", async () => {
            // Arrange
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [
                    concessionFilter("key-empty", emptyConcessionCriteria),
                ]),
            ]);

            // Act
            await runSubscriptionDigest({ asOf });

            // Assert
            expect(
                resolveConcedentOrganizationIdsForFilterMock,
            ).not.toHaveBeenCalled();
            expect(findPubliclyVisibleConcessionsMock).toHaveBeenCalledWith({
                concessionName: undefined,
                concessionaireName: undefined,
                subjectTypes: undefined,
                isAboveEuropeanThreshold: undefined,
                hasRelatedProcedure: undefined,
                districtIds: undefined,
                municipalityIds: undefined,
                settlementIds: undefined,
                concessionKinds: undefined,
                concedentNameMatchOrganizationIds: undefined,
                concessionKindMatchOrganizationIds: undefined,
                noticePublishedFrom: watermark,
                noticePublishedBefore: upperBound,
            });
        });

        it("reports a changed procedure to every subscriber following it", async () => {
            // Arrange
            const changed = buildProcedureDto("procedure-9");
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [
                    {
                        type: SubscriptionFilterType.ProcedureChanges,
                        filter: { procedureId: "procedure-9" },
                        canonicalFilterKey: "procedure-9",
                    },
                ]),
                buildSubscriber("sub-2", [
                    {
                        type: SubscriptionFilterType.ProcedureChanges,
                        filter: { procedureId: "procedure-9" },
                        canonicalFilterKey: "procedure-9",
                    },
                ]),
            ]);
            findChangedPubliclyVisibleProceduresMock.mockResolvedValue([
                changed,
            ]);

            // Act
            await runSubscriptionDigest({ asOf });

            // Assert
            expect(
                findChangedPubliclyVisibleProceduresMock,
            ).toHaveBeenCalledWith(["procedure-9"], watermark, upperBound);
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledWith([
                expect.objectContaining({
                    emailSubscriptionId: "sub-1",
                    changedProcedures: [changed],
                }),
                expect.objectContaining({
                    emailSubscriptionId: "sub-2",
                    changedProcedures: [changed],
                }),
            ]);
        });

        it("reports a changed concession to the subscriber following it", async () => {
            // Arrange
            const changed = buildConcessionDto("concession-9");
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [
                    {
                        type: SubscriptionFilterType.ConcessionChanges,
                        filter: { concessionId: "concession-9" },
                        canonicalFilterKey: "concession-9",
                    },
                ]),
            ]);
            findChangedPubliclyVisibleConcessionsMock.mockResolvedValue([
                changed,
            ]);

            // Act
            await runSubscriptionDigest({ asOf });

            // Assert
            expect(
                findChangedPubliclyVisibleConcessionsMock,
            ).toHaveBeenCalledWith(["concession-9"], watermark, upperBound);
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledWith([
                expect.objectContaining({
                    emailSubscriptionId: "sub-1",
                    changedConcessions: [changed],
                }),
            ]);
        });

        it("skips a followed procedure that did not change in the window and enqueues nothing for it", async () => {
            // Arrange
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [
                    {
                        type: SubscriptionFilterType.ProcedureChanges,
                        filter: { procedureId: "procedure-9" },
                        canonicalFilterKey: "procedure-9",
                    },
                ]),
            ]);
            findChangedPubliclyVisibleProceduresMock.mockResolvedValue([]);

            // Act
            const summary = await runSubscriptionDigest({ asOf });

            // Assert
            expect(summary).toEqual({ matchedEmails: 0 });
            expect(enqueueSubscriptionDigestEmailsMock).not.toHaveBeenCalled();
        });

        it("merges a subscriber's new-procedures and new-concessions matches into one job", async () => {
            // Arrange
            const procedure = buildProcedureDto("procedure-1");
            const concession = buildConcessionDto("concession-1");
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [
                    procedureFilter("key-procedures"),
                    concessionFilter("key-concessions"),
                ]),
            ]);
            findPubliclyVisibleProceduresMock.mockResolvedValue([procedure]);
            findPubliclyVisibleConcessionsMock.mockResolvedValue([concession]);

            // Act
            const summary = await runSubscriptionDigest({ asOf });

            // Assert
            expect(summary).toEqual({ matchedEmails: 1 });
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledTimes(
                1,
            );
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledWith([
                expect.objectContaining({
                    emailSubscriptionId: "sub-1",
                    newProcedures: [procedure],
                    newConcessions: [concession],
                }),
            ]);
        });

        it("limits the subscription listing to the requested subscriptions", async () => {
            // Arrange
            const subscriptionIds = ["sub-1"];

            // Act
            await runSubscriptionDigest({ asOf, subscriptionIds });

            // Assert
            expect(listSubscriptionsForDigestMock).toHaveBeenCalledWith(
                subscriptionIds,
            );
        });

        it("uses the current time and a thirty-minute grace window when no options are given", async () => {
            // Arrange
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(asOf);
            getLastDigestRunWatermarkMock.mockResolvedValue(null);

            // Act
            await runSubscriptionDigest();

            // Assert
            expect(recordDigestRunCompletedMock).toHaveBeenCalledWith({
                id: expect.any(String),
                startedAt: asOf,
                completedAt: upperBound,
                matchedEmailCount: 0,
            });
        });

        it("starts the window at the upper bound when no run has completed before", async () => {
            // Arrange
            getLastDigestRunWatermarkMock.mockResolvedValue(null);
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [procedureFilter("key-procedures")]),
            ]);

            // Act
            await runSubscriptionDigest({ asOf });

            // Assert
            expect(findPubliclyVisibleProceduresMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    noticePublishedFrom: upperBound,
                    noticePublishedBefore: upperBound,
                }),
            );
        });
    });

    describe("failure", () => {
        it("leaves the watermark untouched when gathering the digest data fails", async () => {
            // Arrange
            const gatherError = new Error("procedure search unavailable");
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [procedureFilter("key-procedures")]),
            ]);
            findPubliclyVisibleProceduresMock.mockRejectedValue(gatherError);

            // Act
            const running = runSubscriptionDigest({ asOf });

            // Assert
            await expect(running).rejects.toBe(gatherError);
            expect(recordDigestRunCompletedMock).not.toHaveBeenCalled();
            expect(enqueueSubscriptionDigestEmailsMock).not.toHaveBeenCalled();
        });

        it("does not record the run when enqueuing the emails fails", async () => {
            // Arrange
            const enqueueError = new Error("queue unavailable");
            listSubscriptionsForDigestMock.mockResolvedValue([
                buildSubscriber("sub-1", [procedureFilter("key-procedures")]),
            ]);
            findPubliclyVisibleProceduresMock.mockResolvedValue([
                buildProcedureDto("procedure-1"),
            ]);
            enqueueSubscriptionDigestEmailsMock.mockRejectedValue(enqueueError);

            // Act
            const running = runSubscriptionDigest({ asOf });

            // Assert
            await expect(running).rejects.toBe(enqueueError);
            expect(recordDigestRunCompletedMock).not.toHaveBeenCalled();
        });
    });
});
