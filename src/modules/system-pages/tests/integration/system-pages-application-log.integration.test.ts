import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { updateSystemPageAction } from "../../application/update-system-page/update-system-page.action";
import { SystemPageType } from "../../domain/system-page-type";

// System pages are three singleton rows shared by the whole integration run,
// and no seed creates them, so whether a row exists is order-dependent. This
// spec owns AccessibilityPolicy exclusively; no other spec may touch that type.
const ownedType = SystemPageType.AccessibilityPolicy;

describe("updateSystemPageAction", () => {
    describe("success", () => {
        it("records a SystemPage/UpdateSystemPage entry for the acting administrator", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemAdministrator();

            // Act
            const result = await updateSystemPageAction({
                type: ownedType,
                htmlContent: "<p>Accessibility statement</p>",
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.updateSystemPage,
                        contextKey: "systemPageType",
                        contextValue: ownedType,
                    },
                );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.systemPage,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({ systemPageType: ownedType });
        });
    });
});
