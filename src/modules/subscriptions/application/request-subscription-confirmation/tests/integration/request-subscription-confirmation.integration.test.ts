import { beforeEach, describe, expect, it, vi } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { Prisma } from "@/generated/prisma/client";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { sendEmailMock } from "@/tests/integration/module-test-doubles";
import {
    uniqueEmail,
    uniqueIpAddress,
} from "@/tests/integration/unique-fixture-data";
import { SubscriptionFilterType } from "../../../../domain/subscription-filter-type";
import { subscriptionConfirmationRepository } from "../../../../infrastructure/subscription-confirmation-repository";
import { emailSubscriptionTestingRepository } from "../../../../tests/integration/email-subscription-testing-repository";
import { subscriptionConfirmationTestingRepository } from "../../../../tests/integration/subscription-confirmation-testing-repository";
import { subscribeEmailToFilter } from "../../../subscribe-email-to-filter/subscribe-email-to-filter";
import { requestSubscriptionConfirmation } from "../../request-subscription-confirmation";

beforeEach(() => {
    sendEmailMock.mockClear();
});

function newProceduresRequest(overrides: {
    readonly email: string;
    readonly filter?: { readonly concessionName: string };
    readonly canonicalFilterKey?: string;
    readonly ipAddress?: string | null;
}) {
    const filter = overrides.filter ?? { concessionName: "Sunny Beach" };

    return {
        email: overrides.email,
        locale: "bg" as const,
        type: SubscriptionFilterType.NewProcedures,
        filter,
        canonicalFilterKey:
            overrides.canonicalFilterKey ?? JSON.stringify(filter),
        ipAddress: overrides.ipAddress ?? null,
    };
}

describe("requestSubscriptionConfirmation", () => {
    describe("success", () => {
        it("stages a filter and sends a confirmation code when no request is outstanding", async () => {
            // Arrange
            const email = uniqueEmail("first-request");

            // Act
            const result = await requestSubscriptionConfirmation(
                newProceduresRequest({ email }),
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.alreadyConfirmed).toBe(false);
            const confirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(confirmation?.type).toBe(
                SubscriptionFilterType.NewProcedures,
            );
            expect(confirmation?.attemptCount).toBe(0);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription).toBeNull();
            expect(sendEmailMock).toHaveBeenCalledTimes(1);
            expect(sendEmailMock.mock.calls[0]?.[0]).toMatchObject({
                to: email,
            });
        });

        it("short-circuits without sending a code when the exact filter is already confirmed", async () => {
            // Arrange
            const email = uniqueEmail("already-confirmed");
            const filter = { concessionName: "Sunny Beach" };
            const canonicalFilterKey = JSON.stringify(filter);
            await subscribeEmailToFilter({
                email,
                locale: "bg",
                type: SubscriptionFilterType.NewProcedures,
                filter,
                canonicalFilterKey,
            });

            // Act
            const result = await requestSubscriptionConfirmation(
                newProceduresRequest({ email, filter, canonicalFilterKey }),
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.alreadyConfirmed).toBe(true);
            const confirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(confirmation).toBeNull();
            expect(sendEmailMock).not.toHaveBeenCalled();
        });

        it("reuses the outstanding code without sending a new one for an identical resend inside the cooldown", async () => {
            // Arrange
            const email = uniqueEmail("within-cooldown-same-filter");
            await requestSubscriptionConfirmation(
                newProceduresRequest({ email }),
            );
            const firstConfirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );

            // Act
            const result = await requestSubscriptionConfirmation(
                newProceduresRequest({ email }),
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.alreadyConfirmed).toBe(false);
            const secondConfirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(secondConfirmation?.codeHash).toBe(
                firstConfirmation?.codeHash,
            );
            expect(sendEmailMock).toHaveBeenCalledTimes(1);
        });

        it("issues and sends a new code when the staged filter changes inside the resend cooldown", async () => {
            // Arrange: a code sent for one filter must not stay valid once the
            // staged filter is swapped for a different one, so this must
            // behave like a regenerate rather than a silent resend.
            const email = uniqueEmail("within-cooldown-changed-filter");
            await requestSubscriptionConfirmation(
                newProceduresRequest({ email }),
            );
            const firstConfirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            const secondFilter = { concessionName: "Mountain View" };
            const secondCanonicalFilterKey = JSON.stringify(secondFilter);

            // Act
            const result = await requestSubscriptionConfirmation(
                newProceduresRequest({
                    email,
                    filter: secondFilter,
                    canonicalFilterKey: secondCanonicalFilterKey,
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.alreadyConfirmed).toBe(false);
            const secondConfirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(secondConfirmation?.canonicalFilterKey).toBe(
                secondCanonicalFilterKey,
            );
            expect(secondConfirmation?.codeHash).not.toBe(
                firstConfirmation?.codeHash,
            );
            expect(sendEmailMock).toHaveBeenCalledTimes(2);
        });

        it("issues a new code once the resend cooldown has passed", async () => {
            // Arrange
            const email = uniqueEmail("cooldown-expired");
            const realNow = new Date();
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(realNow);

            try {
                await requestSubscriptionConfirmation(
                    newProceduresRequest({ email }),
                );
                const firstConfirmation =
                    await subscriptionConfirmationTestingRepository.findByEmail(
                        email,
                    );
                vi.setSystemTime(new Date(realNow.getTime() + 3 * 60 * 1000));

                // Act
                const result = await requestSubscriptionConfirmation(
                    newProceduresRequest({ email }),
                );

                // Assert
                expectSuccessResult(result);
                const secondConfirmation =
                    await subscriptionConfirmationTestingRepository.findByEmail(
                        email,
                    );
                expect(secondConfirmation?.codeHash).not.toBe(
                    firstConfirmation?.codeHash,
                );
                expect(sendEmailMock).toHaveBeenCalledTimes(2);
            } finally {
                vi.useRealTimers();
            }
        });

        it("retries and succeeds when the initial insert loses a unique-constraint race", async () => {
            // Arrange: Promise.all doesn't guarantee two real concurrent
            // writers actually interleave, so the conflict a second insert
            // would hit is forced directly on the first save attempt instead.
            const email = uniqueEmail("concurrent-first-request");
            const conflictError = new Prisma.PrismaClientKnownRequestError(
                "Unique constraint failed on the fields: (`email`)",
                { code: "P2002", clientVersion: "test" },
            );
            const saveSpy = vi
                .spyOn(subscriptionConfirmationRepository, "save")
                .mockImplementationOnce(async () => {
                    throw conflictError;
                });

            try {
                // Act
                const result = await requestSubscriptionConfirmation(
                    newProceduresRequest({ email }),
                );

                // Assert
                expectSuccessResult(result);
                expect(saveSpy).toHaveBeenCalledTimes(2);
                const confirmation =
                    await subscriptionConfirmationTestingRepository.findByEmail(
                        email,
                    );
                expect(confirmation).not.toBeNull();
            } finally {
                saveSpy.mockRestore();
            }
        });
    });

    describe("failure", () => {
        it("marks delivery as failed and keeps the next resend from being suppressed", async () => {
            // Arrange
            const email = uniqueEmail("send-failed");
            sendEmailMock.mockImplementationOnce(async () => {
                throw new Error("Simulated send failure");
            });

            // Act
            await expect(
                requestSubscriptionConfirmation(
                    newProceduresRequest({ email }),
                ),
            ).rejects.toThrow("Simulated send failure");

            // Assert
            const failedConfirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(failedConfirmation?.lastSendFailed).toBe(true);

            const retryResult = await requestSubscriptionConfirmation(
                newProceduresRequest({ email }),
            );
            expectSuccessResult(retryResult);
            expect(sendEmailMock).toHaveBeenCalledTimes(2);
            const recoveredConfirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(recoveredConfirmation?.lastSendFailed).toBe(false);
        });

        it("rejects a 21st confirmation request from the same IP within the rate-limit window", async () => {
            // Arrange
            const ipAddress = uniqueIpAddress();
            for (let index = 0; index < 20; index += 1) {
                await requestSubscriptionConfirmation(
                    newProceduresRequest({
                        email: uniqueEmail(`ip-throttled-${index}`),
                        ipAddress,
                    }),
                );
            }

            // Act
            const result = await requestSubscriptionConfirmation(
                newProceduresRequest({
                    email: uniqueEmail("ip-throttled-final"),
                    ipAddress,
                }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});
