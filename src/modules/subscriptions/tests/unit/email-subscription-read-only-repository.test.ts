import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";

const { findUniqueMock, findManyMock } = vi.hoisted(() => ({
    findUniqueMock: vi.fn(),
    findManyMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        emailSubscription: {
            findUnique: findUniqueMock,
            findMany: findManyMock,
        },
    }),
    registerAuditActorSessionResolver: vi.fn(),
}));

const { emailSubscriptionReadOnlyRepository } = await import(
    "../../infrastructure/email-subscription-read-only-repository"
);

const subscriptionId = createUuid();
const filterId = createUuid();
const subscriberEmail = "subscriber@example.test";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("emailSubscriptionReadOnlyRepository.findById", () => {
    describe("success", () => {
        it("returns the subscription with its filters in creation order and no related item", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue({
                id: subscriptionId,
                email: subscriberEmail,
                locale: "bg",
                filters: [
                    {
                        id: filterId,
                        type: SubscriptionFilterType.NewProcedures,
                        filter: "45000000",
                    },
                ],
            });

            // Act
            const row =
                await emailSubscriptionReadOnlyRepository.findById(
                    subscriptionId,
                );

            // Assert
            expect(findUniqueMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: subscriptionId },
                    select: expect.objectContaining({
                        filters: expect.objectContaining({
                            orderBy: { createdAt: "asc" },
                        }),
                    }),
                }),
            );
            expect(row).toEqual({
                id: subscriptionId,
                email: subscriberEmail,
                locale: "bg",
                filters: [
                    {
                        id: filterId,
                        type: SubscriptionFilterType.NewProcedures,
                        filter: "45000000",
                        relatedItem: null,
                    },
                ],
            });
        });

        it("returns null when no subscription has the id", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const row =
                await emailSubscriptionReadOnlyRepository.findById(
                    subscriptionId,
                );

            // Assert
            expect(row).toBeNull();
        });
    });
});

describe("emailSubscriptionReadOnlyRepository.listForDigest", () => {
    describe("success", () => {
        it("lists only the scoped subscriptions when subscription ids are given", async () => {
            // Arrange
            const scopedIds = [subscriptionId];
            findManyMock.mockResolvedValue([]);

            // Act
            await emailSubscriptionReadOnlyRepository.listForDigest(scopedIds);

            // Assert
            expect(findManyMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: { in: scopedIds } },
                }),
            );
        });

        it("lists every subscription when no ids are given", async () => {
            // Arrange
            findManyMock.mockResolvedValue([]);

            // Act
            await emailSubscriptionReadOnlyRepository.listForDigest();

            // Assert
            expect(findManyMock).toHaveBeenCalledWith(
                expect.objectContaining({ where: {} }),
            );
        });

        it("maps each subscription to its digest row with canonical filter keys", async () => {
            // Arrange
            findManyMock.mockResolvedValue([
                {
                    id: subscriptionId,
                    email: subscriberEmail,
                    locale: "en",
                    filters: [
                        {
                            type: SubscriptionFilterType.NewProcedures,
                            filter: "45000000",
                            canonicalFilterKey: "cpv:45000000",
                        },
                    ],
                },
            ]);

            // Act
            const rows =
                await emailSubscriptionReadOnlyRepository.listForDigest();

            // Assert
            expect(rows).toEqual([
                {
                    emailSubscriptionId: subscriptionId,
                    email: subscriberEmail,
                    locale: "en",
                    filters: [
                        {
                            type: SubscriptionFilterType.NewProcedures,
                            filter: "45000000",
                            canonicalFilterKey: "cpv:45000000",
                        },
                    ],
                },
            ]);
        });
    });
});
