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
    attachConcessionPublication,
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
    markConcessionPublicationPublished,
} from "../../../../../concessions/tests/integration/concession-initial-data-factory";
import { emailSubscriptionTestingRepository } from "../../../../tests/integration/email-subscription-testing-repository";
import { subscriptionConfirmationTestingRepository } from "../../../../tests/integration/subscription-confirmation-testing-repository";
import { subscribeToConcessionChanges } from "../../subscribe-to-concession-changes";
import { subscribeToConcessionChangesAction } from "../../subscribe-to-concession-changes.action";

beforeEach(() => {
    sendEmailMock.mockClear();
});

async function createPublicConcession(): Promise<{ concessionId: string }> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Concedent Org"),
        concedentName: uniqueName("Concedent"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        concessionName: uniqueName("Sunny Beach Concession"),
    });
    await forceOpenConcession({ concessionId });
    const { concessionPublicationId } = await attachConcessionPublication({
        concessionId,
    });
    await markConcessionPublicationPublished({
        concessionPublicationId,
        publishedAt: new Date(),
    });

    return { concessionId };
}

describe("subscribeToConcessionChanges", () => {
    describe("success", () => {
        it("stages a filter and sends a confirmation code for a publicly visible concession", async () => {
            // Arrange
            const { concessionId } = await createPublicConcession();
            const email = uniqueEmail("concession-subscriber");

            // Act
            const result = await subscribeToConcessionChanges({
                email,
                locale: "bg",
                concessionId,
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
        it("rejects a concession id that does not exist", async () => {
            // Arrange
            const email = uniqueEmail("nonexistent-concession");
            const concessionId = "00000000-0000-0000-0000-000000000000";

            // Act
            const result = await subscribeToConcessionChanges({
                email,
                locale: "bg",
                concessionId,
                ipAddress: null,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects a concession that has not been published yet", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Draft Concedent Org"),
                concedentName: uniqueName("Draft Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Draft Concession"),
            });
            const email = uniqueEmail("draft-concession-subscriber");

            // Act
            const result = await subscribeToConcessionChanges({
                email,
                locale: "bg",
                concessionId,
                ipAddress: null,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});

describe("subscribeToConcessionChangesAction", () => {
    describe("success", () => {
        it("requests a confirmation code for a valid email to a publicly visible concession", async () => {
            // Arrange
            const { concessionId } = await createPublicConcession();
            const email = uniqueEmail("action-concession-subscriber");

            // Act
            const result = await subscribeToConcessionChangesAction({
                email,
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects an invalid email", async () => {
            // Arrange
            const { concessionId } = await createPublicConcession();

            // Act
            const result = await subscribeToConcessionChangesAction({
                email: "not-an-email",
                concessionId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["email"]],
            });
        });
    });
});
