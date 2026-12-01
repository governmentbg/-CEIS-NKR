import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { addSystemAdminEmployee } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueEmail } from "@/tests/integration/unique-fixture-data";
import { createDraftContentPageAction } from "../../application/create-draft-content-page/create-draft-content-page.action";
import { publicContentTestingRepository } from "./public-content-testing-repository";

describe("createDraftContentPageAction", () => {
    describe("success", () => {
        it("persists a real, empty ContentPage for a system moderator", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const first = await createDraftContentPageAction();
            const second = await createDraftContentPageAction();

            // Assert
            if (!first.isSuccess || !second.isSuccess) {
                throw new Error(
                    "Expected createDraftContentPageAction to succeed",
                );
            }
            expect(first.value.pageId).not.toBe(second.value.pageId);

            const persisted =
                await publicContentTestingRepository.findContentPageById(
                    first.value.pageId,
                );
            expect(persisted?.htmlContent).toBe("");
        });
    });

    describe("failure", () => {
        it("forbids a user without the public content manage permission", async () => {
            // Arrange
            await addSystemAdminEmployee({
                email: uniqueEmail("administrator-create-draft-page"),
                roles: [authorizationRoleNames.systemGlobalAdministrator],
                signInAsEmployee: true,
            });

            // Act / Assert
            await expect(createDraftContentPageAction()).rejects.toThrow();
        });
    });
});
