import { describe, expect, it } from "vitest";

import { ManagementCard } from "@/components/common/management-card";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const title = "Прекратяване";
const description = "Прекратяването е възможно.";
const buttonLabel = "Прекрати";
const linkLabel = "Отиди в Документи";
const documentsHref = "/concedent/org-1/concessions/concession-1/documents";
const accentClassName = "border-l-orange-500";

describe("ManagementCard", () => {
    describe("success", () => {
        it("renders an executable card with its title, precondition, control and accent", async () => {
            // Arrange / Act
            const { container, getByRole, getByText } = renderWithLocalization(
                <ManagementCard
                    description={description}
                    emphasis="executable"
                    title={title}
                >
                    <button type="button">{buttonLabel}</button>
                </ManagementCard>,
            );

            // Assert
            const card = container.querySelector(
                "[data-emphasis='executable']",
            );
            expect(
                getByRole("heading", { level: 2, name: title }),
            ).toBeVisible();
            expect(getByText(description)).toBeVisible();
            expect(getByRole("button", { name: buttonLabel })).toBeEnabled();
            expect(card).toHaveClass(accentClassName);
            await expectNoAccessibilityViolations(container);
        });

        it("renders a guidance card without the accent", async () => {
            // Arrange / Act
            const { container, getByRole, queryByRole } =
                renderWithLocalization(
                    <ManagementCard
                        description={description}
                        emphasis="guidance"
                        title={title}
                    >
                        <a href={documentsHref}>{linkLabel}</a>
                    </ManagementCard>,
                );

            // Assert
            const card = container.querySelector("[data-emphasis='guidance']");
            expect(getByRole("link", { name: linkLabel })).toHaveAttribute(
                "href",
                documentsHref,
            );
            expect(queryByRole("button")).toBeNull();
            expect(card).not.toBeNull();
            expect(card).not.toHaveClass(accentClassName);
            await expectNoAccessibilityViolations(container);
        });
    });
});
