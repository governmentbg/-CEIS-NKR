import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DecisionRow } from "@/components/common/decision-row";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const href = "/concedent/org-1/procedures/procedure-1/opening-decision";
const label = "Решение за откриване";
const triggerLabel = "Действия с решението";
const openLabel = "Отвори";

describe("DecisionRow", () => {
    describe("success", () => {
        it("links the decision name to the decision and offers opening it from the actions menu", async () => {
            // Arrange
            const { container, getByRole, findByRole } = renderWithLocalization(
                <ul>
                    <DecisionRow href={href} label={label} />
                </ul>,
            );
            await expectNoAccessibilityViolations(container);

            // Act
            fireEvent.click(getByRole("button", { name: triggerLabel }));

            // Assert
            expect(getByRole("link", { name: label })).toHaveAttribute(
                "href",
                href,
            );
            expect(
                await findByRole("menuitem", { name: openLabel }),
            ).toHaveAttribute("href", href);
        });
    });
});
