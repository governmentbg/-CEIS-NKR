import { describe, expect, it } from "vitest";

import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

import { WorkingCopyEnrichmentBanner } from "../../working-copy-enrichment-banner";

const bannerText =
    "Записът е мигриран от предишния регистър. Основните му данни и формулярът се преглеждат и допълват в работното копие. Дотогава останалите действия са блокирани.";
const goToWorkingCopyLabel = "Към работното копие";
const notCreatedText = "Работното копие все още не е създадено.";
const workingCopyHref =
    "/concedent/11111111-1111-7111-8111-111111111111/concessions/22222222-2222-7222-8222-222222222222";

describe("WorkingCopyEnrichmentBanner", () => {
    describe("success", () => {
        it("links to the working copy once it exists", async () => {
            // Arrange
            const href = workingCopyHref;

            // Act
            const { container, getByRole, getByText, queryByText } =
                renderWithLocalization(
                    <WorkingCopyEnrichmentBanner workingCopyHref={href} />,
                );

            // Assert
            expect(getByText(bannerText)).toBeVisible();
            expect(
                getByRole("link", { name: goToWorkingCopyLabel }),
            ).toHaveAttribute("href", href);
            expect(queryByText(notCreatedText)).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("says the working copy is not created yet when there is none", () => {
            // Arrange
            const missingWorkingCopyHref = null;

            // Act
            const { getByText, queryByRole } = renderWithLocalization(
                <WorkingCopyEnrichmentBanner
                    workingCopyHref={missingWorkingCopyHref}
                />,
            );

            // Assert
            expect(getByText(bannerText)).toBeVisible();
            expect(getByText(notCreatedText)).toBeVisible();
            expect(
                queryByRole("link", { name: goToWorkingCopyLabel }),
            ).toBeNull();
        });
    });
});
