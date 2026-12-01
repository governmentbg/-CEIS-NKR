import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization-client";
import {
    AwaitingEnrichmentLockProvider,
    AwaitingEnrichmentLockTooltip,
} from "@/components/common/awaiting-enrichment-lock";
import { Button } from "@/components/ui/button";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const actionLabel = "Създаване на изменение";
const basicDataLockedMessage =
    "Действието ще стане достъпно, след като попълните и запазите основните данни на мигрирания запис.";
const workingCopyLockedMessage =
    "Действието ще стане достъпно, след като финализирате прегледа и допълването в работното копие.";
const notDiscardableMessage =
    "Работното копие за преглед и допълване на мигрирана концесия не може да бъде отхвърлено.";

describe("AwaitingEnrichmentLockTooltip", () => {
    describe("success", () => {
        it("explains the lock with the basic-data message outside a provider", async () => {
            // Arrange
            const user = userEvent.setup();
            const { container, findByText } = renderWithLocalization(
                <AwaitingEnrichmentLockTooltip isLocked>
                    <Button disabled>{actionLabel}</Button>
                </AwaitingEnrichmentLockTooltip>,
            );

            // Act
            await user.tab();

            // Assert
            expect(await findByText(basicDataLockedMessage)).toBeVisible();
            await expectNoAccessibilityViolations(container);
        });

        it("explains the lock with the message the provider carries", async () => {
            // Arrange
            const user = userEvent.setup();
            const { findByText } = renderWithLocalization(
                <AwaitingEnrichmentLockProvider
                    isLocked
                    messageKeyword={
                        str.common.migratedRecord.enrichment
                            .workingCopyActionLocked
                    }
                >
                    <AwaitingEnrichmentLockTooltip isLocked>
                        <Button disabled>{actionLabel}</Button>
                    </AwaitingEnrichmentLockTooltip>
                </AwaitingEnrichmentLockProvider>,
            );

            // Act
            await user.tab();

            // Assert
            expect(await findByText(workingCopyLockedMessage)).toBeVisible();
        });

        it("explains the lock with its own message over the provider's", async () => {
            // Arrange
            const user = userEvent.setup();
            const { findByText } = renderWithLocalization(
                <AwaitingEnrichmentLockProvider
                    isLocked
                    messageKeyword={
                        str.common.migratedRecord.enrichment
                            .workingCopyActionLocked
                    }
                >
                    <AwaitingEnrichmentLockTooltip
                        isLocked
                        messageKeyword={
                            str.common.migratedRecord.errors
                                .workingCopyNotDiscardable
                        }
                    >
                        <Button disabled>{actionLabel}</Button>
                    </AwaitingEnrichmentLockTooltip>
                </AwaitingEnrichmentLockProvider>,
            );

            // Act
            await user.tab();

            // Assert
            expect(await findByText(notDiscardableMessage)).toBeVisible();
        });
    });
});
