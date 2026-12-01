import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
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

import { addSubscriptionFilter } from "../../application/add-subscription-filter/add-subscription-filter";

function createSubscription(): EmailSubscription {
    const result = EmailSubscription.create({
        email: "subscriber@example.test",
        locale: "bg",
    });
    expectSuccessResult(result);

    return result.value;
}

function buildProceduresInput(
    emailSubscriptionId: string,
    concessionName: string,
) {
    return {
        emailSubscriptionId,
        type: SubscriptionFilterType.NewProcedures,
        filters: { concessionName },
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("addSubscriptionFilter", () => {
    describe("success", () => {
        it("adds a new-procedures filter in its canonical form and saves the subscription", async () => {
            // Arrange
            const subscription = createSubscription();
            const concessionName = "  Sunny Beach  ";
            const input = buildProceduresInput(subscription.id, concessionName);
            emailSubscriptionRepositoryMock.findById.mockResolvedValue(
                subscription,
            );
            const canonicalFilter = canonicalizeNewProceduresFilter(
                input.filters,
            );

            // Act
            const result = await addSubscriptionFilter(input);

            // Assert
            expectSuccessResult(result);
            expect(
                emailSubscriptionRepositoryMock.findById,
            ).toHaveBeenCalledWith(subscription.id);
            expect(emailSubscriptionRepositoryMock.save).toHaveBeenCalledWith(
                subscription,
            );
            expect(subscription.filters).toHaveLength(1);
            expect(subscription.filters[0].type).toBe(
                SubscriptionFilterType.NewProcedures,
            );
            expect(subscription.filters[0].filter).toEqual(canonicalFilter);
            expect(subscription.filters[0].canonicalFilterKey).toBe(
                hashCanonicalFilterKey(toCanonicalFilterKey(canonicalFilter)),
            );
        });

        it("adds a new-concessions filter in its canonical form", async () => {
            // Arrange
            const subscription = createSubscription();
            const filters = {
                concessionName: "Harbour",
                isAboveEuropeanThreshold: true,
            };
            const input = {
                emailSubscriptionId: subscription.id,
                type: SubscriptionFilterType.NewConcessions,
                filters,
            };
            emailSubscriptionRepositoryMock.findById.mockResolvedValue(
                subscription,
            );
            const canonicalFilter = canonicalizeNewConcessionsFilter(filters);

            // Act
            const result = await addSubscriptionFilter(input);

            // Assert
            expectSuccessResult(result);
            expect(emailSubscriptionRepositoryMock.save).toHaveBeenCalledWith(
                subscription,
            );
            expect(subscription.filters[0].type).toBe(
                SubscriptionFilterType.NewConcessions,
            );
            expect(subscription.filters[0].filter).toEqual(canonicalFilter);
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the subscription does not exist", async () => {
            // Arrange
            const input = buildProceduresInput(createUuid(), "Sunny Beach");
            emailSubscriptionRepositoryMock.findById.mockResolvedValue(null);

            // Act
            const result = await addSubscriptionFilter(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.subscriptions.errors.notFound,
            );
            expect(emailSubscriptionRepositoryMock.save).not.toHaveBeenCalled();
        });

        it("returns the validation failure of the filter when the subscription's identifier is invalid", async () => {
            // Arrange
            const invalidSubscriptionId = "not-a-uuid";
            const subscription = new EmailSubscription({
                id: invalidSubscriptionId,
                email: "subscriber@example.test",
                locale: "bg",
                filters: [],
            });
            const input = buildProceduresInput(
                invalidSubscriptionId,
                "Sunny Beach",
            );
            emailSubscriptionRepositoryMock.findById.mockResolvedValue(
                subscription,
            );

            // Act
            const result = await addSubscriptionFilter(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["emailSubscriptionId"]],
            });
            expect(subscription.filters).toHaveLength(0);
            expect(emailSubscriptionRepositoryMock.save).not.toHaveBeenCalled();
        });

        it("returns a duplicate-filter validation failure when the same filter is already present", async () => {
            // Arrange
            const subscription = createSubscription();
            const input = buildProceduresInput(subscription.id, "Sunny Beach");
            emailSubscriptionRepositoryMock.findById.mockResolvedValue(
                subscription,
            );
            await addSubscriptionFilter(input);
            emailSubscriptionRepositoryMock.save.mockClear();

            // Act
            const result = await addSubscriptionFilter(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["filters"]],
            });
            expect(result.error.messageKeyword).toBe(
                str.subscriptions.errors.duplicateFilter,
            );
            expect(subscription.filters).toHaveLength(1);
            expect(emailSubscriptionRepositoryMock.save).not.toHaveBeenCalled();
        });
    });
});
