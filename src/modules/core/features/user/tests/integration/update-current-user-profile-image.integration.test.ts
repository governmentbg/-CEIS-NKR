import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import {
    createConcedent,
    createPublicImageDocument,
} from "@/tests/integration/shared-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";

import { updateCurrentUserProfileImageAction } from "../../application/update-current-user-profile-image/update-current-user-profile-image.action";
import { UserProfileImageUpdatedEvent } from "../../domain/domain-events";
import { userTestingRepository } from "./user-testing-repository";

const missingDocumentId = "00000000-0000-7000-8000-000000000000";
const unrelatedScopeId = "11111111-1111-7111-8111-111111111111";

describe("updateCurrentUserProfileImageAction", () => {
    describe("success", () => {
        it("attaches a document scoped to the user as the profile image", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Wisteria Municipality",
                concedentName: "Wisteria Roads Concedent",
                signInAsConcedent: true,
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: concedent.employeeUserId,
                name: "avatar.png",
            });

            // Act
            const result = await updateCurrentUserProfileImageAction({
                documentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.imageUrl).not.toBe("");
            expect(
                capturedDomainEvents.some(
                    (event) => event.type === UserProfileImageUpdatedEvent.type,
                ),
            ).toBe(true);

            const persisted = await userTestingRepository.findById(
                concedent.employeeUserId,
            );
            expect(persisted?.imageDocumentId).toBe(documentId);
            expect(persisted?.imageUrl).toBe(result.value.imageUrl);
        });
    });

    describe("failure", () => {
        it("rejects an unauthenticated caller", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(
                updateCurrentUserProfileImageAction({
                    documentId: missingDocumentId,
                }),
            ).rejects.toThrow();
        });

        it("rejects a document that does not exist", async () => {
            // Arrange
            await createConcedent({
                organizationName: "Magnolia Municipality",
                concedentName: "Magnolia Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const result = await updateCurrentUserProfileImageAction({
                documentId: missingDocumentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects a document scoped to a different owner", async () => {
            // Arrange
            await createConcedent({
                organizationName: "Dogwood Municipality",
                concedentName: "Dogwood Roads Concedent",
                signInAsConcedent: true,
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: unrelatedScopeId,
                name: "foreign-avatar.png",
            });

            // Act
            const result = await updateCurrentUserProfileImageAction({
                documentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});
