import { beforeEach, describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { sendEmailMock } from "@/tests/integration/module-test-doubles";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
    createPublishedProcedureForOfficer,
} from "../../../../../procedures/features/procedure/tests/integration/procedure-initial-data-factory";
import { emailSubscriptionTestingRepository } from "../../../../tests/integration/email-subscription-testing-repository";
import { subscriptionConfirmationTestingRepository } from "../../../../tests/integration/subscription-confirmation-testing-repository";
import { subscribeToProcedureChanges } from "../../subscribe-to-procedure-changes";
import { subscribeToProcedureChangesAction } from "../../subscribe-to-procedure-changes.action";

beforeEach(() => {
    sendEmailMock.mockClear();
});

async function createPublicProcedure(): Promise<{ procedureId: string }> {
    await createConcedentOfficer({
        organizationName: uniqueName("Concedent Org"),
        concedentName: uniqueName("Concedent"),
    });

    return createPublishedProcedureForOfficer({
        concessionName: uniqueName("Sunny Beach Concession"),
        publicationNumber: uniqueName("PN"),
        publishedAt: new Date(),
    });
}

describe("subscribeToProcedureChanges", () => {
    describe("success", () => {
        it("stages a filter and sends a confirmation code for a publicly visible procedure", async () => {
            // Arrange
            const { procedureId } = await createPublicProcedure();
            const email = uniqueEmail("procedure-subscriber");

            // Act
            const result = await subscribeToProcedureChanges({
                email,
                locale: "bg",
                procedureId,
                ipAddress: null,
            });

            // Assert
            expectSuccessResult(result);
            const confirmation =
                await subscriptionConfirmationTestingRepository.findByEmail(
                    email,
                );
            expect(confirmation).not.toBeNull();
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription).toBeNull();
            expect(sendEmailMock).toHaveBeenCalledTimes(1);
        });
    });

    describe("failure", () => {
        it("rejects a procedure id that does not exist", async () => {
            // Arrange
            const email = uniqueEmail("nonexistent-procedure");
            const procedureId = "00000000-0000-0000-0000-000000000000";

            // Act
            const result = await subscribeToProcedureChanges({
                email,
                locale: "bg",
                procedureId,
                ipAddress: null,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects a procedure that has not been published yet", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Draft Concedent Org"),
                concedentName: uniqueName("Draft Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Draft Concession"),
            });
            const email = uniqueEmail("draft-procedure-subscriber");

            // Act
            const result = await subscribeToProcedureChanges({
                email,
                locale: "bg",
                procedureId,
                ipAddress: null,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});

describe("subscribeToProcedureChangesAction", () => {
    describe("success", () => {
        it("requests a confirmation code for a valid email to a publicly visible procedure", async () => {
            // Arrange
            const { procedureId } = await createPublicProcedure();
            const email = uniqueEmail("action-procedure-subscriber");

            // Act
            const result = await subscribeToProcedureChangesAction({
                email,
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects an invalid email", async () => {
            // Arrange
            const { procedureId } = await createPublicProcedure();

            // Act
            const result = await subscribeToProcedureChangesAction({
                email: "not-an-email",
                procedureId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["email"]],
            });
        });
    });
});
