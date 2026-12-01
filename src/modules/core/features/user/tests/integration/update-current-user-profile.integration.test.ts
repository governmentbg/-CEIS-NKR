import { afterEach, describe, expect, it } from "vitest";

import { featureFlags } from "@/building-blocks/application/feature-flags";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";

import { updateCurrentUserProfileAction } from "../../application/update-current-user-profile/update-current-user-profile.action";
import { userTestingRepository } from "./user-testing-repository";

// The seeded users default to the "bg" culture.
const currentCulture = "bg";
const originalCanChangeLanguage = featureFlags.canChangeLanguage;

afterEach(() => {
    featureFlags.canChangeLanguage = originalCanChangeLanguage;
});

describe("updateCurrentUserProfileAction", () => {
    describe("success", () => {
        it("updates the signed-in user's profile fields", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Juniper Municipality",
                concedentName: "Juniper Roads Concedent",
                signInAsConcedent: true,
            });
            const email = "updated@example.com";
            const firstName = "Updated";
            const middleName = "Middle";
            const lastName = "Surname";
            const workPosition = "Registry Officer";
            const phone = "+359888123456";

            // Act
            const result = await updateCurrentUserProfileAction({
                email,
                culture: currentCulture,
                firstName,
                middleName,
                lastName,
                workPosition,
                phone,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await userTestingRepository.findById(
                concedent.employeeUserId,
            );
            expect(persisted?.email).toBe(email);
            expect(persisted?.firstName).toBe(firstName);
            expect(persisted?.middleName).toBe(middleName);
            expect(persisted?.lastName).toBe(lastName);
            expect(persisted?.workPosition).toBe(workPosition);
            expect(persisted?.phone).toBe(phone);
            expect(persisted?.culture).toBe(currentCulture);
        });
    });

    describe("failure", () => {
        it("rejects an unauthenticated caller", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(
                updateCurrentUserProfileAction({
                    email: "updated@example.com",
                    culture: currentCulture,
                    firstName: "Anonymous",
                    middleName: "",
                    lastName: "",
                    workPosition: "",
                    phone: "",
                }),
            ).rejects.toThrow();
        });

        it("rejects changing the culture while the language feature is disabled", async () => {
            // Arrange
            featureFlags.canChangeLanguage = false;
            const concedent = await createConcedent({
                organizationName: "Hawthorne Municipality",
                concedentName: "Hawthorne Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const result = await updateCurrentUserProfileAction({
                email: "updated@example.com",
                culture: "en",
                firstName: "Updated",
                middleName: "",
                lastName: "",
                workPosition: "",
                phone: "",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persisted = await userTestingRepository.findById(
                concedent.employeeUserId,
            );
            expect(persisted?.culture).toBe(currentCulture);
        });
    });
});
