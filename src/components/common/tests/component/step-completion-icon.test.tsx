import { describe, expect, it } from "vitest";

import { StepCompletionIcon } from "@/components/common/step-completion";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

describe("StepCompletionIcon", () => {
    describe("success", () => {
        it.each([
            ["inProgress", "В процес на попълване"],
            ["complete", "Попълнено"],
            ["locked", "Попълнено, без възможност за промяна"],
        ] as const)(
            "names the %s state for assistive technology",
            async (state, accessibleName) => {
                // Arrange & Act
                const { container, getByRole } = renderWithLocalization(
                    <StepCompletionIcon state={state} />,
                );

                // Assert
                expect(getByRole("img")).toHaveAccessibleName(accessibleName);
                await expectNoAccessibilityViolations(container);
            },
        );

        it("renders an empty slot hidden from assistive technology for no state", async () => {
            // Arrange & Act
            const { container, queryByRole } = renderWithLocalization(
                <StepCompletionIcon state={null} />,
            );

            // Assert
            expect(queryByRole("img")).not.toBeInTheDocument();
            expect(container.firstElementChild).toHaveAttribute(
                "aria-hidden",
                "true",
            );
            await expectNoAccessibilityViolations(container);
        });
    });
});
