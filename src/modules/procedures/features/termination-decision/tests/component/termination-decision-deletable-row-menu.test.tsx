import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { TerminationDecisionDeletableRowMenu } from "../../components/termination-decision-delete-action";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock(
    "../../application/delete-termination-decision/delete-termination-decision.action",
    () => ({
        deleteTerminationDecisionAction: vi.fn(),
    }),
);

const href = "/concedent/org-1/procedures/procedure-1/termination-decision";
const triggerLabel = "Действия с решението";
const openLabel = "Отвори";
const deleteLabel = "Изтриване";
const confirmationTitle = "Да се изтрие ли решението за прекратяване?";

describe("TerminationDecisionDeletableRowMenu", () => {
    describe("success", () => {
        it("asks for confirmation before deleting the decision chosen from the actions menu", async () => {
            // Arrange
            const { container, getByRole, findByRole } = renderWithLocalization(
                <TerminationDecisionDeletableRowMenu
                    href={href}
                    organizationId="org-1"
                    terminationDecisionId="termination-decision-1"
                />,
            );
            await expectNoAccessibilityViolations(container);
            fireEvent.click(getByRole("button", { name: triggerLabel }));
            expect(
                await findByRole("menuitem", { name: openLabel }),
            ).toHaveAttribute("href", href);

            // Act
            fireEvent.click(getByRole("menuitem", { name: deleteLabel }));

            // Assert
            expect(
                await findByRole("dialog", { name: confirmationTitle }),
            ).toBeVisible();
        });
    });
});
