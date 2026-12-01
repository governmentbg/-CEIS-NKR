import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { EmailSubscription } from "../../domain/email-subscription";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";

function createSubscription(email = "Subscriber@Example.TEST") {
    const result = EmailSubscription.create({ email, locale: "bg" });
    expectSuccessResult(result);

    return result.value;
}

function addFilterAndGetId(
    subscription: EmailSubscription,
    canonicalFilterKey: string,
    filter: unknown = { concessionName: "Sunny Beach" },
): string {
    const result = subscription.addFilter({
        type: SubscriptionFilterType.NewProcedures,
        filter,
        canonicalFilterKey,
    });
    expectSuccessResult(result);

    const added = subscription.filters.find(
        (candidate) => candidate.canonicalFilterKey === canonicalFilterKey,
    );
    if (!added) {
        throw new Error("Expected the filter to have been added.");
    }

    return added.id;
}

describe("EmailSubscription.create", () => {
    describe("success", () => {
        it("trims and lowercases the email", () => {
            // Act
            const subscription = createSubscription(
                "  Subscriber@Example.TEST  ",
            );

            // Assert
            expect(subscription.email).toBe("subscriber@example.test");
        });
    });
});

describe("addFilter", () => {
    describe("success", () => {
        it("adds a filter that is not already present", () => {
            // Arrange
            const subscription = createSubscription();

            // Act
            const result = subscription.addFilter({
                type: SubscriptionFilterType.NewProcedures,
                filter: { concessionName: "Sunny Beach" },
                canonicalFilterKey: "key-1",
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.wasAdded).toBe(true);
            expect(subscription.filters).toHaveLength(1);
        });

        it("does not duplicate a filter with the same type and canonical key", () => {
            // Arrange
            const subscription = createSubscription();
            subscription.addFilter({
                type: SubscriptionFilterType.NewProcedures,
                filter: { concessionName: "Sunny Beach" },
                canonicalFilterKey: "key-1",
            });

            // Act
            const result = subscription.addFilter({
                type: SubscriptionFilterType.NewProcedures,
                filter: { concessionName: "Sunny Beach" },
                canonicalFilterKey: "key-1",
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.wasAdded).toBe(false);
            expect(subscription.filters).toHaveLength(1);
        });
    });

    describe("failure", () => {
        it("propagates a validation failure instead of silently dropping the filter", () => {
            // Arrange
            const subscription = createSubscription();

            // Act
            const result = subscription.addFilter({
                type: SubscriptionFilterType.NewProcedures,
                filter: { concessionName: "Sunny Beach" },
                canonicalFilterKey: "",
            });

            // Assert
            expectFailureResult(result);
            expect(subscription.filters).toHaveLength(0);
        });
    });
});

describe("updateFilter", () => {
    describe("success", () => {
        it("updates the filter in place and keeps the same filter identity", () => {
            // Arrange
            const subscription = createSubscription();
            const filterId = addFilterAndGetId(subscription, "key-1", {
                concessionName: "Sunny Beach",
            });
            const updatedFilter = { concessionName: "Golden Sands" };

            // Act
            const result = subscription.updateFilter({
                filterId,
                type: SubscriptionFilterType.NewProcedures,
                filter: updatedFilter,
                canonicalFilterKey: "key-1-updated",
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.wasUpdated).toBe(true);
            expect(subscription.filters).toHaveLength(1);
            expect(subscription.filters[0]?.id).toBe(filterId);
            expect(subscription.filters[0]?.filter).toEqual(updatedFilter);
            expect(subscription.filters[0]?.canonicalFilterKey).toBe(
                "key-1-updated",
            );
        });

        it("does not treat editing a filter to its own current values as a collision", () => {
            // Arrange
            const subscription = createSubscription();
            const filterId = addFilterAndGetId(subscription, "key-1");
            addFilterAndGetId(subscription, "key-2");

            // Act
            const result = subscription.updateFilter({
                filterId,
                type: SubscriptionFilterType.NewProcedures,
                filter: { concessionName: "Sunny Beach" },
                canonicalFilterKey: "key-1",
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.wasUpdated).toBe(true);
        });

        it("does not apply the update when it collides with a different existing filter", () => {
            // Arrange
            const subscription = createSubscription();
            const filterId = addFilterAndGetId(subscription, "key-1", {
                concessionName: "Sunny Beach",
            });
            addFilterAndGetId(subscription, "key-2", {
                concessionName: "Golden Sands",
            });

            // Act
            const result = subscription.updateFilter({
                filterId,
                type: SubscriptionFilterType.NewProcedures,
                filter: { concessionName: "Golden Sands" },
                canonicalFilterKey: "key-2",
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.wasUpdated).toBe(false);
            const unchanged = subscription.filters.find(
                (filter) => filter.id === filterId,
            );
            expect(unchanged?.canonicalFilterKey).toBe("key-1");
            expect(unchanged?.filter).toEqual({
                concessionName: "Sunny Beach",
            });
        });
    });

    describe("failure", () => {
        it("throws for a filter id that does not belong to this subscription", () => {
            // Arrange
            const subscription = createSubscription();

            // Act & Assert
            expect(() =>
                subscription.updateFilter({
                    filterId: "unknown-filter-id",
                    type: SubscriptionFilterType.NewProcedures,
                    filter: { concessionName: "Sunny Beach" },
                    canonicalFilterKey: "key-1",
                }),
            ).toThrow();
        });

        it("throws when the filter id belongs to a filter of a different type", () => {
            // Arrange
            const subscription = createSubscription();
            const filterId = addFilterAndGetId(subscription, "key-1");

            // Act & Assert
            expect(() =>
                subscription.updateFilter({
                    filterId,
                    type: SubscriptionFilterType.NewConcessions,
                    filter: { concessionName: "Sunny Beach" },
                    canonicalFilterKey: "key-1",
                }),
            ).toThrow();
        });
    });
});

describe("removeFilter", () => {
    describe("success", () => {
        it("removes an already-persisted filter and records it in removedFilterIds", () => {
            // Arrange
            const filterId = createUuid();
            const subscription = new EmailSubscription({
                id: createUuid(),
                email: "subscriber@example.test",
                locale: "bg",
                filters: [
                    {
                        id: filterId,
                        emailSubscriptionId: "ignored",
                        type: SubscriptionFilterType.NewProcedures,
                        filter: { concessionName: "Sunny Beach" },
                        canonicalFilterKey: "key-1",
                    },
                ],
            });

            // Act
            subscription.removeFilter(filterId);

            // Assert
            expect(subscription.filters).toHaveLength(0);
            expect(subscription.removedFilterIds).toEqual([filterId]);
        });

        it("does not record removedFilterIds for a filter added and removed before the first save", () => {
            // Arrange
            const subscription = createSubscription();
            const filterId = addFilterAndGetId(subscription, "key-1");

            // Act
            subscription.removeFilter(filterId);

            // Assert
            expect(subscription.filters).toHaveLength(0);
            expect(subscription.removedFilterIds).toEqual([]);
        });
    });

    describe("failure", () => {
        it("throws for a filter id that does not belong to this subscription", () => {
            // Arrange
            const subscription = createSubscription();

            // Act & Assert
            expect(() =>
                subscription.removeFilter("unknown-filter-id"),
            ).toThrow();
        });
    });
});
