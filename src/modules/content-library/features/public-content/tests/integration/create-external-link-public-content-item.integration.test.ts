import { describe, expect, it } from "vitest";

import { expectFailureResult } from "@/tests/default-assertions";
import { redirectMock } from "@/tests/integration/module-test-doubles";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createExternalLinkPublicContentItemAction } from "../../application/create-external-link-public-content-item/create-external-link-public-content-item.action";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";

describe("createExternalLinkPublicContentItemAction", () => {
    describe("success", () => {
        it("persists a new external link as a system moderator and redirects to the list", async () => {
            // Arrange
            const name = uniqueName("External Site");
            const externalUrl = "https://example.com";
            redirectMock.mockClear();
            await signInAsSeededSystemModerator();

            // Act
            await createExternalLinkPublicContentItemAction({
                name,
                externalUrl,
                isPublic: "on",
            });

            // Assert
            expect(redirectMock).toHaveBeenLastCalledWith(
                "/admin/public-content",
            );
            const items = await publicContentReadOnlyRepository.findAll();
            const persisted = items.find((item) => item.name === name);
            expect(persisted?.externalUrl).toBe(externalUrl);
            expect(persisted?.isPublic).toBe(true);
        });

        it("defaults isPublic to false when the checkbox is unchecked", async () => {
            // Arrange
            const name = uniqueName("Private External Site");
            redirectMock.mockClear();
            await signInAsSeededSystemModerator();

            // Act
            await createExternalLinkPublicContentItemAction({
                name,
                externalUrl: "https://example.com",
                isPublic: undefined,
            });

            // Assert
            const items = await publicContentReadOnlyRepository.findAll();
            const persisted = items.find((item) => item.name === name);
            expect(persisted?.isPublic).toBe(false);
        });
    });

    describe("failure", () => {
        it("rejects an invalid externalUrl", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await createExternalLinkPublicContentItemAction({
                name: uniqueName("Invalid Url Site"),
                externalUrl: "not a url",
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["externalUrl"]] });
        });

        it("forbids a user without the public content manage permission", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                createExternalLinkPublicContentItemAction({
                    name: uniqueName("Forbidden Site"),
                    externalUrl: "https://example.com",
                    isPublic: undefined,
                }),
            ).rejects.toThrow();
        });
    });
});
