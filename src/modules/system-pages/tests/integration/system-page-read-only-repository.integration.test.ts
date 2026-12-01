import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { updateSystemPageAction } from "../../application/update-system-page/update-system-page.action";
import { SystemPageType } from "../../domain/system-page-type";
import { systemPageReadOnlyRepository } from "../../infrastructure/system-page-read-only-repository";

// System pages are three singleton rows shared by the whole integration run,
// and no seed creates them, so whether a row exists is order-dependent. This
// spec owns Feedback exclusively, which is why it is the only one allowed to
// assert the "not saved yet" state; no other spec may touch that type.
const ownedType = SystemPageType.Feedback;

describe("systemPageReadOnlyRepository", () => {
    describe("success", () => {
        it("returns null for a type that has not been saved, then its content once saved", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const htmlContent = "<p>Reach us at the registry desk</p>";

            // Act
            const contentBeforeSave =
                await systemPageReadOnlyRepository.findContentByType(ownedType);
            const saveResult = await updateSystemPageAction({
                type: ownedType,
                htmlContent,
            });
            const contentAfterSave =
                await systemPageReadOnlyRepository.findContentByType(ownedType);

            // Assert
            expect(contentBeforeSave).toBeNull();
            expectSuccessResult(saveResult);
            expect(contentAfterSave?.type).toBe(ownedType);
            expect(contentAfterSave?.htmlContent).toBe(htmlContent);
            expect(contentAfterSave?.updatedAt).toBeInstanceOf(Date);
        });

        it("includes a saved type in the summaries", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const saveResult = await updateSystemPageAction({
                type: ownedType,
                htmlContent: "<p>Feedback details</p>",
            });
            expectSuccessResult(saveResult);

            // Act
            const summaries =
                await systemPageReadOnlyRepository.findAllSummaries();

            // Assert
            expect(
                summaries.filter((summary) => summary.type === ownedType),
            ).toHaveLength(1);
        });
    });
});
