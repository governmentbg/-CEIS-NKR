import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { updateSystemPageAction } from "../../application/update-system-page/update-system-page.action";
import { SystemPageType } from "../../domain/system-page-type";
import { systemPageTestingRepository } from "./system-page-testing-repository";

// System pages are three singleton rows shared by the whole integration run,
// and no seed creates them, so whether a row exists is order-dependent. This
// spec owns PrivacyPolicy exclusively; no other spec may touch that type.
const ownedType = SystemPageType.PrivacyPolicy;

describe("updateSystemPageAction", () => {
    describe("success", () => {
        it("creates the row on the first save and updates it in place afterwards", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const createdHtmlContent = "<p>First published policy</p>";
            const updatedHtmlContent = "<p>Revised policy</p>";

            // Act
            const createResult = await updateSystemPageAction({
                type: ownedType,
                htmlContent: createdHtmlContent,
            });
            const persistedAfterCreate =
                await systemPageTestingRepository.findByType(ownedType);
            const updateResult = await updateSystemPageAction({
                type: ownedType,
                htmlContent: updatedHtmlContent,
            });

            // Assert
            expectSuccessResult(createResult);
            expect(persistedAfterCreate?.htmlContent).toBe(createdHtmlContent);
            expectSuccessResult(updateResult);
            const persistedAfterUpdate =
                await systemPageTestingRepository.findByType(ownedType);
            expect(persistedAfterUpdate?.htmlContent).toBe(updatedHtmlContent);
            expect(persistedAfterUpdate?.id).toBe(persistedAfterCreate?.id);
            await expect(
                systemPageTestingRepository.countByType(ownedType),
            ).resolves.toBe(1);
        });

        it("strips a script tag from the html content before persisting", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const sanitizedHtmlContent = "<p>Policy</p>";

            // Act
            const result = await updateSystemPageAction({
                type: ownedType,
                htmlContent: `${sanitizedHtmlContent}<script>alert(1)</script>`,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await systemPageTestingRepository.findByType(ownedType);
            expect(persisted?.htmlContent).toBe(sanitizedHtmlContent);
        });

        it("strips an image tag the shared editor's allowlist does not permit", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const sanitizedHtmlContent = "<p>Policy without images</p>";

            // Act
            const result = await updateSystemPageAction({
                type: ownedType,
                htmlContent: `${sanitizedHtmlContent}<img src="https://example.test/logo.png">`,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await systemPageTestingRepository.findByType(ownedType);
            expect(persisted?.htmlContent).toBe(sanitizedHtmlContent);
        });
    });

    describe("failure", () => {
        it("rejects whitespace-only html content, leaving the stored content unchanged", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const storedHtmlContent = "<p>Content that must survive</p>";
            const setupResult = await updateSystemPageAction({
                type: ownedType,
                htmlContent: storedHtmlContent,
            });
            expectSuccessResult(setupResult);

            // Act
            const result = await updateSystemPageAction({
                type: ownedType,
                htmlContent: "   ",
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["htmlContent"]] });
            const persisted =
                await systemPageTestingRepository.findByType(ownedType);
            expect(persisted?.htmlContent).toBe(storedHtmlContent);
        });

        it("rejects html content that sanitizes down to nothing", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await updateSystemPageAction({
                type: ownedType,
                htmlContent: "<script>alert(1)</script>",
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["htmlContent"]] });
        });

        it("rejects an unknown system page type", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const unknownType = "terms_of_service";

            // Act
            const result = await updateSystemPageAction({
                type: unknownType as SystemPageType,
                htmlContent: "<p>Terms</p>",
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["type"]] });
        });

        it("forbids a system moderator without the system pages permission", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act & Assert
            await expect(
                updateSystemPageAction({
                    type: ownedType,
                    htmlContent: "<p>Not allowed</p>",
                }),
            ).rejects.toThrow();
        });
    });
});
