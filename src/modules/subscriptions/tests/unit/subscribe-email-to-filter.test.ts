import { beforeEach, describe, expect, it, vi } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { EmailSubscription } from "../../domain/email-subscription";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";

const { emailSubscriptionRepositoryMock, isUniqueConstraintViolationMock } =
    vi.hoisted(() => ({
        emailSubscriptionRepositoryMock: {
            findByEmail: vi.fn(),
            save: vi.fn(),
        },
        isUniqueConstraintViolationMock: vi.fn(),
    }));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransactionForResult: (operation: () => Promise<unknown>) =>
            operation(),
        isUniqueConstraintViolation: isUniqueConstraintViolationMock,
    }),
);

vi.mock("../../infrastructure/email-subscription-repository", () => ({
    emailSubscriptionRepository: emailSubscriptionRepositoryMock,
}));

import { subscribeEmailToFilter } from "../../application/subscribe-email-to-filter/subscribe-email-to-filter";

const canonicalFilterKey = "concession-name-sunny-beach";

function buildInput(email: string, locale: "bg" | "en" = "bg") {
    return {
        email,
        locale,
        type: SubscriptionFilterType.NewProcedures,
        filter: { concessionName: "Sunny Beach" },
        canonicalFilterKey,
    } as const;
}

function createExistingSubscription(): EmailSubscription {
    const result = EmailSubscription.create({
        email: "subscriber@example.test",
        locale: "bg",
    });
    expectSuccessResult(result);

    return result.value;
}

beforeEach(() => {
    vi.resetAllMocks();
    isUniqueConstraintViolationMock.mockReturnValue(false);
    emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(null);
    emailSubscriptionRepositoryMock.save.mockResolvedValue(undefined);
});

describe("subscribeEmailToFilter", () => {
    describe("success", () => {
        it("creates a subscription for a new email in its normalized form and saves it with the filter", async () => {
            // Arrange
            const input = buildInput("  Subscriber@Example.TEST  ", "en");
            emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(null);

            // Act
            const result = await subscribeEmailToFilter(input);

            // Assert
            expectSuccessResult(result);
            expect(
                emailSubscriptionRepositoryMock.findByEmail,
            ).toHaveBeenCalledWith("subscriber@example.test");
            const [saved] = emailSubscriptionRepositoryMock.save.mock.calls[0];
            expect(saved.email).toBe("subscriber@example.test");
            expect(saved.locale).toBe("en");
            expect(saved.filters).toHaveLength(1);
            expect(saved.filters[0].canonicalFilterKey).toBe(
                canonicalFilterKey,
            );
        });

        it("updates the locale of an existing subscription and adds the filter to it", async () => {
            // Arrange
            const existing = createExistingSubscription();
            const input = buildInput(existing.email, "en");
            emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(
                existing,
            );

            // Act
            const result = await subscribeEmailToFilter(input);

            // Assert
            expectSuccessResult(result);
            expect(existing.locale).toBe("en");
            expect(existing.filters).toHaveLength(1);
            expect(emailSubscriptionRepositoryMock.save).toHaveBeenCalledWith(
                existing,
            );
        });

        it("runs the after-save step once the subscription is saved", async () => {
            // Arrange
            const input = buildInput("subscriber@example.test");
            emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(null);
            const afterSave = vi.fn(async () => {
                expect(
                    emailSubscriptionRepositoryMock.save,
                ).toHaveBeenCalledTimes(1);
            });

            // Act
            const result = await subscribeEmailToFilter(input, afterSave);

            // Assert
            expectSuccessResult(result);
            expect(afterSave).toHaveBeenCalledTimes(1);
        });

        it("retries as an update when a concurrent first subscribe wins the unique constraint", async () => {
            // Arrange
            const input = buildInput("subscriber@example.test");
            const uniqueViolation = new Error("unique");
            isUniqueConstraintViolationMock.mockReturnValue(true);
            emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(null);
            emailSubscriptionRepositoryMock.save
                .mockRejectedValueOnce(uniqueViolation)
                .mockResolvedValueOnce(undefined);

            // Act
            const result = await subscribeEmailToFilter(input);

            // Assert
            expectSuccessResult(result);
            expect(isUniqueConstraintViolationMock).toHaveBeenCalledWith(
                uniqueViolation,
            );
            expect(
                emailSubscriptionRepositoryMock.findByEmail,
            ).toHaveBeenCalledTimes(2);
            expect(emailSubscriptionRepositoryMock.save).toHaveBeenCalledTimes(
                2,
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure when the email cannot form a subscription", async () => {
            // Arrange
            const input = buildInput("not-an-email");
            emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(null);

            // Act
            const result = await subscribeEmailToFilter(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["email"]],
            });
            expect(emailSubscriptionRepositoryMock.save).not.toHaveBeenCalled();
        });

        it("returns the failure reported when the filter cannot be added", async () => {
            // Arrange
            const existing = createExistingSubscription();
            const input = {
                ...buildInput(existing.email),
                canonicalFilterKey: "",
            };
            emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(
                existing,
            );

            // Act
            const result = await subscribeEmailToFilter(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["canonicalFilterKey"]],
            });
            expect(existing.filters).toHaveLength(0);
            expect(emailSubscriptionRepositoryMock.save).not.toHaveBeenCalled();
        });

        it("rethrows an error that is not a unique constraint violation", async () => {
            // Arrange
            const input = buildInput("subscriber@example.test");
            const databaseError = new Error("connection lost");
            emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(null);
            emailSubscriptionRepositoryMock.save.mockRejectedValue(
                databaseError,
            );

            // Act
            const subscribing = subscribeEmailToFilter(input);

            // Assert
            await expect(subscribing).rejects.toBe(databaseError);
            expect(
                emailSubscriptionRepositoryMock.findByEmail,
            ).toHaveBeenCalledTimes(1);
        });

        it("rethrows the error of the retry attempt after a unique constraint violation", async () => {
            // Arrange
            const input = buildInput("subscriber@example.test");
            isUniqueConstraintViolationMock.mockReturnValue(true);
            emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(null);
            emailSubscriptionRepositoryMock.save.mockRejectedValueOnce(
                new Error("unique"),
            );
            const afterSave = vi.fn(async () => {
                throw new Error("after-save failed");
            });

            // Act
            const subscribing = subscribeEmailToFilter(input, afterSave);

            // Assert
            await expect(subscribing).rejects.toThrow("after-save failed");
            expect(afterSave).toHaveBeenCalledTimes(1);
        });
    });
});
