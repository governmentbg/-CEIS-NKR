import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { toCanonicalFilterKey } from "../../domain/canonical-subscription-filter";
import { EmailSubscription } from "../../domain/email-subscription";
import { canonicalizeNewConcessionsFilter } from "../../domain/new-concessions-filter";
import { canonicalizeNewProceduresFilter } from "../../domain/new-procedures-filter";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import { hashCanonicalFilterKey } from "../../infrastructure/canonical-filter-key-hash";

const { emailSubscriptionRepositoryMock } = vi.hoisted(() => ({
    emailSubscriptionRepositoryMock: {
        findById: vi.fn(),
        save: vi.fn(),
    },
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransactionForResult: (operation: () => Promise<unknown>) =>
            operation(),
    }),
);

vi.mock("../../infrastructure/email-subscription-repository", () => ({
    emailSubscriptionRepository: emailSubscriptionRepositoryMock,
}));

import { updateSubscriptionFilter } from "../../application/update-subscription-filter/update-subscription-filter";

function computeCanonicalFilterKey(concessionName: string): string {
    const canonicalFilter = canonicalizeNewProceduresFilter({ concessionName });

    return hashCanonicalFilterKey(toCanonicalFilterKey(canonicalFilter));
}

function createSubscriptionWithFilters(concessionNames: readonly string[]) {
    const result = EmailSubscription.create({
        email: "subscriber@example.test",
        locale: "bg",
    });
    expectSuccessResult(result);
    const subscription = result.value;

    for (const concessionName of concessionNames) {
        subscription.addFilter({
            type: SubscriptionFilterType.NewProcedures,
            filter: { concessionName },
            canonicalFilterKey: computeCanonicalFilterKey(concessionName),
        });
    }

    return subscription;
}

function findFilterIdByName(
    subscription: EmailSubscription,
    concessionName: string,
): string {
    const key = computeCanonicalFilterKey(concessionName);
    const filter = subscription.filters.find(
        (candidate) => candidate.canonicalFilterKey === key,
    );
    if (!filter) {
        throw new Error(`Expected a filter for "${concessionName}".`);
    }

    return filter.id;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateSubscriptionFilter", () => {
    describe("success", () => {
        it("replaces the filter with its canonical form and saves the subscription", async () => {
            // Arrange
            const subscription = createSubscriptionWithFilters(["Sunny Beach"]);
            const filterId = findFilterIdByName(subscription, "Sunny Beach");
            const updatedName = "  Golden Sands ";
            const input = {
                emailSubscriptionId: subscription.id,
                filterId,
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: updatedName },
            };
            emailSubscriptionRepositoryMock.findById.mockResolvedValue(
                subscription,
            );

            // Act
            const result = await updateSubscriptionFilter(input);

            // Assert
            expectSuccessResult(result);
            expect(
                emailSubscriptionRepositoryMock.findById,
            ).toHaveBeenCalledWith(subscription.id);
            expect(emailSubscriptionRepositoryMock.save).toHaveBeenCalledWith(
                subscription,
            );
            const updated = subscription.filters.find(
                (candidate) => candidate.id === filterId,
            );
            expect(updated?.filter).toEqual(
                canonicalizeNewProceduresFilter({
                    concessionName: updatedName,
                }),
            );
            expect(updated?.canonicalFilterKey).toBe(
                computeCanonicalFilterKey(updatedName),
            );
        });

        it("replaces a new-concessions filter with its canonical new-concessions form", async () => {
            // Arrange
            const subscription = createSubscriptionWithFilters([]);
            const originalFilter = { concessionName: "Harbour" };
            subscription.addFilter({
                type: SubscriptionFilterType.NewConcessions,
                filter: originalFilter,
                canonicalFilterKey: hashCanonicalFilterKey(
                    toCanonicalFilterKey(
                        canonicalizeNewConcessionsFilter(originalFilter),
                    ),
                ),
            });
            const filterId = subscription.filters[0].id;
            const updatedFilters = {
                concessionName: "  Port  ",
                municipalityIds: ["1"],
            };
            emailSubscriptionRepositoryMock.findById.mockResolvedValue(
                subscription,
            );

            // Act
            const result = await updateSubscriptionFilter({
                emailSubscriptionId: subscription.id,
                filterId,
                type: SubscriptionFilterType.NewConcessions,
                filters: updatedFilters,
            });

            // Assert
            expectSuccessResult(result);
            const updated = subscription.filters.find(
                (candidate) => candidate.id === filterId,
            );
            expect(updated?.filter).toEqual(
                canonicalizeNewConcessionsFilter(updatedFilters),
            );
            expect(emailSubscriptionRepositoryMock.save).toHaveBeenCalledWith(
                subscription,
            );
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the subscription does not exist", async () => {
            // Arrange
            const input = {
                emailSubscriptionId: createUuid(),
                filterId: createUuid(),
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: "Sunny Beach" },
            };
            emailSubscriptionRepositoryMock.findById.mockResolvedValue(null);

            // Act
            const result = await updateSubscriptionFilter(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.subscriptions.errors.notFound,
            );
            expect(emailSubscriptionRepositoryMock.save).not.toHaveBeenCalled();
        });

        it("returns the failure reported by the subscription when the filter cannot be updated", async () => {
            // Arrange
            const subscription = createSubscriptionWithFilters(["Sunny Beach"]);
            const input = {
                emailSubscriptionId: subscription.id,
                filterId: findFilterIdByName(subscription, "Sunny Beach"),
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: "Golden Sands" },
            };
            const rejection = failure({
                kind: failureKind.validation,
                messageKeyword: str.subscriptions.errors.notFound,
            });
            emailSubscriptionRepositoryMock.findById.mockResolvedValue(
                subscription,
            );
            vi.spyOn(subscription, "updateFilter").mockReturnValue(rejection);

            // Act
            const result = await updateSubscriptionFilter(input);

            // Assert
            expect(result).toBe(rejection);
            expect(emailSubscriptionRepositoryMock.save).not.toHaveBeenCalled();
        });

        it("returns a duplicate-filter validation failure when the edited criteria match another filter", async () => {
            // Arrange
            const subscription = createSubscriptionWithFilters([
                "Sunny Beach",
                "Golden Sands",
            ]);
            const input = {
                emailSubscriptionId: subscription.id,
                filterId: findFilterIdByName(subscription, "Sunny Beach"),
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: "Golden Sands" },
            };
            emailSubscriptionRepositoryMock.findById.mockResolvedValue(
                subscription,
            );

            // Act
            const result = await updateSubscriptionFilter(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["filters"]],
            });
            expect(result.error.messageKeyword).toBe(
                str.subscriptions.errors.duplicateFilter,
            );
            expect(emailSubscriptionRepositoryMock.save).not.toHaveBeenCalled();
        });
    });
});
