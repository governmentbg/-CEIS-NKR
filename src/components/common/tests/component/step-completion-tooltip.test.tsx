import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
    StepCompletionIcon,
    StepCompletionTooltip,
} from "@/components/common/step-completion";
import {
    Collapsible,
    CollapsiblePanel,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const stepLabel = "Основни данни";
const completeTooltip = "Попълнено";
const inProgressTooltip = "В процес на попълване";
const nextControlLabel = "Следваща стъпка";
const panelText = "Раздели";

describe("StepCompletionTooltip", () => {
    describe("success", () => {
        it("opens the tooltip when keyboard focus reaches the wrapped link", async () => {
            // Arrange
            const user = userEvent.setup();
            const { container, findByText, getByRole } = renderWithLocalization(
                <StepCompletionTooltip state="complete">
                    <a href="/step">
                        <StepCompletionIcon state="complete" />
                        <span>{stepLabel}</span>
                    </a>
                </StepCompletionTooltip>,
            );

            // Act
            await user.tab();

            // Assert
            expect(getByRole("link")).toHaveFocus();
            expect(getByRole("link")).toHaveAccessibleName(
                expect.stringContaining(completeTooltip),
            );
            expect(await findByText(completeTooltip)).toBeVisible();
            await expectNoAccessibilityViolations(container);
        });

        it("opens the tooltip when keyboard focus reaches the wrapped collapsible trigger", async () => {
            // Arrange
            const user = userEvent.setup();
            const { findByText, getByRole } = renderWithLocalization(
                <Collapsible>
                    <StepCompletionTooltip state="inProgress">
                        <CollapsibleTrigger>
                            <StepCompletionIcon state="inProgress" />
                            <span>{stepLabel}</span>
                        </CollapsibleTrigger>
                    </StepCompletionTooltip>
                    <CollapsiblePanel>{panelText}</CollapsiblePanel>
                </Collapsible>,
            );

            // Act
            await user.tab();

            // Assert
            expect(getByRole("button")).toHaveFocus();
            expect(getByRole("button")).toHaveAccessibleName(
                expect.stringContaining(inProgressTooltip),
            );
            expect(await findByText(inProgressTooltip)).toBeVisible();
        });

        it("keeps the wrapped collapsible trigger toggling its panel", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByText } = renderWithLocalization(
                <Collapsible>
                    <StepCompletionTooltip state="inProgress">
                        <CollapsibleTrigger>
                            <StepCompletionIcon state="inProgress" />
                            <span>{stepLabel}</span>
                        </CollapsibleTrigger>
                    </StepCompletionTooltip>
                    <CollapsiblePanel>{panelText}</CollapsiblePanel>
                </Collapsible>,
            );

            // Act
            await user.tab();
            await user.keyboard("{Enter}");

            // Assert
            expect(getByText(panelText)).toBeVisible();
        });

        it("adds no tab stop besides the wrapped control", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole } = renderWithLocalization(
                <>
                    <StepCompletionTooltip state="complete">
                        <a href="/step">
                            <StepCompletionIcon state="complete" />
                            <span>{stepLabel}</span>
                        </a>
                    </StepCompletionTooltip>
                    <button type="button">{nextControlLabel}</button>
                </>,
            );

            // Act
            await user.tab();
            await user.tab();

            // Assert
            expect(
                getByRole("button", { name: nextControlLabel }),
            ).toHaveFocus();
        });

        it("renders the control without a tooltip for no state", async () => {
            // Arrange
            const user = userEvent.setup();
            const { container, getByRole, queryByText } =
                renderWithLocalization(
                    <StepCompletionTooltip state={null}>
                        <a href="/step">
                            <StepCompletionIcon state={null} />
                            <span>{stepLabel}</span>
                        </a>
                    </StepCompletionTooltip>,
                );

            // Act
            await user.tab();

            // Assert
            expect(getByRole("link")).toHaveFocus();
            expect(queryByText(completeTooltip)).not.toBeInTheDocument();
            expect(queryByText(inProgressTooltip)).not.toBeInTheDocument();
            await expectNoAccessibilityViolations(container);
        });
    });
});
