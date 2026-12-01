import { beforeEach, describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { sendEmailMock } from "@/tests/integration/module-test-doubles";
import { uniqueEmail } from "@/tests/integration/unique-fixture-data";
import { emailSubscriptionTestingRepository } from "../../../../tests/integration/email-subscription-testing-repository";
import { subscriptionConfirmationTestingRepository } from "../../../../tests/integration/subscription-confirmation-testing-repository";
import { subscribeToNewConcessions } from "../../subscribe-to-new-concessions";
import { subscribeToNewConcessionsAction } from "../../subscribe-to-new-concessions.action";

beforeEach(() => {
    sendEmailMock.mockClear();
});

describe("subscribeToNewConcessions", () => {
    describe("success", () => {
        it("stages the given filter and sends a confirmation code, without subscribing yet", async () => {
            // Arrange
            const email = uniqueEmail("new-concession-subscriber");

            // Act
            const result = await subscribeToNewConcessions({
                email,
                locale: "bg",
                filters: { concessionName: "Sunny Beach" },
                ipAddress: null,
            });

            // Assert
            expectSuccessResult(result);
            const confirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(confirmation?.locale).toBe("bg");
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription).toBeNull();
            expect(sendEmailMock).toHaveBeenCalledTimes(1);
            expect(sendEmailMock.mock.calls[0]?.[0]).toMatchObject({
                to: email,
            });
        });

        it("normalizes the email to lowercase and trimmed", async () => {
            // Arrange
            const email = uniqueEmail("normalized-concession");

            // Act
            const result = await subscribeToNewConcessions({
                email: `  ${email.toUpperCase()}  `,
                locale: "bg",
                filters: { concessionName: "Sunny Beach" },
                ipAddress: null,
            });

            // Assert
            expectSuccessResult(result);
            const confirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(confirmation).not.toBeNull();
        });
    });
});

describe("subscribeToNewConcessionsAction", () => {
    describe("success", () => {
        it("requests a confirmation code for a valid email with the given filters", async () => {
            // Arrange
            const email = uniqueEmail("action-concession-subscriber");

            // Act
            const result = await subscribeToNewConcessionsAction({
                email,
                filters: { concessionName: "Sunny Beach" },
            });

            // Assert
            expectSuccessResult(result);
            const confirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(confirmation).not.toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects an invalid email", async () => {
            // Act
            const result = await subscribeToNewConcessionsAction({
                email: "not-an-email",
                filters: { concessionName: "Sunny Beach" },
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["email"]],
            });
        });
    });
});
