import { beforeEach, describe, expect, it, vi } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    isConcessionPubliclyVisibleMock,
    isProcedurePubliclyVisibleMock,
    sendEmailMock,
} from "@/tests/integration/module-test-doubles";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";
import { SubscriptionFilterType } from "../../../../domain/subscription-filter-type";
import { emailSubscriptionTestingRepository } from "../../../../tests/integration/email-subscription-testing-repository";
import { subscriptionConfirmationTestingRepository } from "../../../../tests/integration/subscription-confirmation-testing-repository";
import { requestSubscriptionConfirmation } from "../../../request-subscription-confirmation/request-subscription-confirmation";
import { confirmSubscription } from "../../confirm-subscription";

beforeEach(() => {
    sendEmailMock.mockClear();
    isProcedurePubliclyVisibleMock.mockReset();
    isProcedurePubliclyVisibleMock.mockResolvedValue(true);
    isConcessionPubliclyVisibleMock.mockReset();
    isConcessionPubliclyVisibleMock.mockResolvedValue(true);
});

function latestSentCode(): string {
    const lastCall = sendEmailMock.mock.calls.at(-1) as
        | [{ template: { props: { code: string } } }]
        | undefined;
    const code = lastCall?.[0]?.template.props.code;
    if (!code) {
        throw new Error("Expected a confirmation email to have been sent.");
    }

    return code;
}

async function requestNewProceduresConfirmation(
    email: string,
): Promise<string> {
    const filter = { concessionName: uniqueName("Sunny Beach") };
    await requestSubscriptionConfirmation({
        email,
        locale: "bg",
        type: SubscriptionFilterType.NewProcedures,
        filter,
        canonicalFilterKey: JSON.stringify(filter),
        ipAddress: null,
    });

    return latestSentCode();
}

describe("confirmSubscription", () => {
    describe("success", () => {
        it("promotes a new-procedures confirmation and removes the pending confirmation", async () => {
            // Arrange
            const email = uniqueEmail("confirm-success");
            const code = await requestNewProceduresConfirmation(email);

            // Act
            const result = await confirmSubscription({ email, code });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.filters).toHaveLength(1);
            const confirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(confirmation).toBeNull();
        });

        it("normalizes the email to lowercase and trimmed before matching the pending confirmation", async () => {
            // Arrange
            const email = uniqueEmail("confirm-normalized");
            const code = await requestNewProceduresConfirmation(email);

            // Act
            const result = await confirmSubscription({
                email: `  ${email.toUpperCase()}  `,
                code,
            });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription).not.toBeNull();
        });

        it("adds a second filter to an email that already has a confirmed subscription", async () => {
            // Arrange
            const email = uniqueEmail("confirm-second-filter");
            const firstCode = await requestNewProceduresConfirmation(email);
            await confirmSubscription({ email, code: firstCode });
            const secondCode = await requestNewProceduresConfirmation(email);

            // Act
            const result = await confirmSubscription({
                email,
                code: secondCode,
            });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.filters).toHaveLength(2);
        });

        it("promotes a procedure-changes confirmation when the procedure is still publicly visible", async () => {
            // Arrange
            const email = uniqueEmail("confirm-procedure-changes");
            const filter = {
                procedureId: "11111111-1111-1111-1111-111111111111",
            };
            await requestSubscriptionConfirmation({
                email,
                locale: "bg",
                type: SubscriptionFilterType.ProcedureChanges,
                filter,
                canonicalFilterKey: JSON.stringify(filter),
                ipAddress: null,
            });
            const code = latestSentCode();

            // Act
            const result = await confirmSubscription({ email, code });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.filters).toHaveLength(1);
        });

        it("promotes a concession-changes confirmation when the concession is still publicly visible", async () => {
            // Arrange
            const email = uniqueEmail("confirm-concession-changes");
            const filter = {
                concessionId: "11111111-1111-1111-1111-111111111111",
            };
            await requestSubscriptionConfirmation({
                email,
                locale: "bg",
                type: SubscriptionFilterType.ConcessionChanges,
                filter,
                canonicalFilterKey: JSON.stringify(filter),
                ipAddress: null,
            });
            const code = latestSentCode();

            // Act
            const result = await confirmSubscription({ email, code });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.filters).toHaveLength(1);
        });
    });

    describe("failure", () => {
        it("rejects when no confirmation is pending for the email", async () => {
            // Arrange
            const email = uniqueEmail("confirm-missing");

            // Act
            const result = await confirmSubscription({
                email,
                code: "12345678",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["code"]],
            });
        });

        it("records a failed attempt and rejects an incorrect code", async () => {
            // Arrange
            const email = uniqueEmail("confirm-wrong-code");
            await requestNewProceduresConfirmation(email);

            // Act
            const result = await confirmSubscription({
                email,
                code: "00000000",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            const confirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(confirmation?.attemptCount).toBe(1);
        });

        it("rejects once the attempt count reaches the block threshold, even with the correct code", async () => {
            // Arrange
            const email = uniqueEmail("confirm-blocked");
            const code = await requestNewProceduresConfirmation(email);
            for (let index = 0; index < 5; index += 1) {
                await confirmSubscription({ email, code: "00000000" });
            }

            // Act
            const result = await confirmSubscription({ email, code });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription).toBeNull();
        });

        it("removes the pending confirmation and rejects an expired code", async () => {
            // Arrange
            const email = uniqueEmail("confirm-expired");
            const realNow = new Date();
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(realNow);

            try {
                const code = await requestNewProceduresConfirmation(email);
                vi.setSystemTime(new Date(realNow.getTime() + 30 * 60 * 1000));

                // Act
                const result = await confirmSubscription({ email, code });

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [["code"]],
                });
                const confirmation =
                    await subscriptionConfirmationTestingRepository.findByEmail(
                        email,
                    );
                expect(confirmation).toBeNull();
                const subscription =
                    await emailSubscriptionTestingRepository.findByEmail(email);
                expect(subscription).toBeNull();
            } finally {
                vi.useRealTimers();
            }
        });

        it("removes the pending confirmation and rejects when the procedure is no longer publicly visible", async () => {
            // Arrange
            const email = uniqueEmail("confirm-procedure-gone");
            const filter = {
                procedureId: "11111111-1111-1111-1111-111111111111",
            };
            await requestSubscriptionConfirmation({
                email,
                locale: "bg",
                type: SubscriptionFilterType.ProcedureChanges,
                filter,
                canonicalFilterKey: JSON.stringify(filter),
                ipAddress: null,
            });
            const code = latestSentCode();
            isProcedurePubliclyVisibleMock.mockResolvedValueOnce(false);

            // Act
            const result = await confirmSubscription({ email, code });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            const confirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(confirmation).toBeNull();
        });

        it("removes the pending confirmation and rejects when the concession is no longer publicly visible", async () => {
            // Arrange
            const email = uniqueEmail("confirm-concession-gone");
            const filter = {
                concessionId: "11111111-1111-1111-1111-111111111111",
            };
            await requestSubscriptionConfirmation({
                email,
                locale: "bg",
                type: SubscriptionFilterType.ConcessionChanges,
                filter,
                canonicalFilterKey: JSON.stringify(filter),
                ipAddress: null,
            });
            const code = latestSentCode();
            isConcessionPubliclyVisibleMock.mockResolvedValueOnce(false);

            // Act
            const result = await confirmSubscription({ email, code });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            const confirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(confirmation).toBeNull();
        });
    });
});
