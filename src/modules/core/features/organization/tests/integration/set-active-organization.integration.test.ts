import { beforeEach, describe, expect, it } from "vitest";

import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { failureKind, success } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { expectFailureResult } from "@/tests/default-assertions";
import { redirectMock } from "@/tests/integration/module-test-doubles";
import {
    blockOrganization,
    createConcedent,
} from "@/tests/integration/shared-initial-data-factory";
import { setActiveOrganizationAction } from "../../application/set-active-organization/set-active-organization.action";

beforeEach(() => {
    redirectMock.mockClear();
});

function buildFormData(organizationId: string): FormData {
    const formData = new FormData();
    formData.set("organizationId", organizationId);

    return formData;
}

describe("setActiveOrganizationAction", () => {
    describe("success", () => {
        it("redirects to the workspace of an organization the user belongs to", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Greenfield Municipality",
                concedentName: "Greenfield Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            await setActiveOrganizationAction(
                success(),
                buildFormData(concedent.organizationId),
            );

            // Assert
            expect(redirectMock).toHaveBeenCalledWith(
                `/concedent/${concedent.organizationId}`,
            );
            const currentUser =
                await authorizationService.getCurrentUserContext();
            expect(currentUser?.activeOrganizationId).toBe(
                concedent.organizationId,
            );
            expect(currentUser?.activeOrganizationType).toBe(
                OrganizationType.Concedent,
            );
        });
    });

    describe("failure", () => {
        it("rejects switching to an organization the user does not belong to", async () => {
            // Arrange
            const otherOrganization = await createConcedent({
                organizationName: "Riverbend Municipality",
                concedentName: "Riverbend Roads Concedent",
            });
            await createConcedent({
                organizationName: "Hillcrest Municipality",
                concedentName: "Hillcrest Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const result = await setActiveOrganizationAction(
                success(),
                buildFormData(otherOrganization.organizationId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(redirectMock).not.toHaveBeenCalled();
            const currentUser =
                await authorizationService.getCurrentUserContext();
            expect(currentUser?.activeOrganizationId).not.toBe(
                otherOrganization.organizationId,
            );
        });

        it("rejects switching to a blocked organization the user belongs to", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Stormhaven Municipality",
                concedentName: "Stormhaven Roads Concedent",
                signInAsConcedent: true,
            });
            await blockOrganization(concedent.organizationId);

            // Act / Assert
            await expect(
                setActiveOrganizationAction(
                    success(),
                    buildFormData(concedent.organizationId),
                ),
            ).rejects.toThrow();
            expect(redirectMock).not.toHaveBeenCalled();
        });

        it("rejects an organization id that is not a valid identifier", async () => {
            // Arrange
            await createConcedent({
                organizationName: "Westfield Municipality",
                concedentName: "Westfield Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const result = await setActiveOrganizationAction(
                success(),
                buildFormData("not-a-uuid"),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["organizationId"]],
            });
        });
    });
});
