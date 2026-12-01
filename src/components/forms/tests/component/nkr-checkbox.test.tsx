import { describe, expect, it } from "vitest";

import { NkrCheckbox } from "@/components/forms/nkr-checkbox";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { validationErrorForField } from "@/tests/component/field-error-fixture";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = "Финансиран от ЕС";
const fieldName = "euFundedProject";

describe("NkrCheckbox accessibility", () => {
    describe("success", () => {
        it("has no violations with a label", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrCheckbox label={label} name={fieldName} />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("names the checkbox from its label", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrCheckbox label={label} name={fieldName} />,
            );

            // Assert
            expect(getByRole("checkbox")).toHaveAccessibleName(label);
        });

        it("points the checkbox at its own error message", async () => {
            // Arrange
            const { getByRole } = renderWithLocalization(
                <NkrCheckbox
                    label={label}
                    name={fieldName}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Act
            const checkbox = getByRole("checkbox");
            const error = getByRole("alert");

            // Assert
            expect(checkbox).toBeInvalid();
            expect(checkbox).toHaveAccessibleDescription(
                error.textContent ?? "",
            );
        });

        it("exposes the description to assistive technology", async () => {
            // Arrange
            const description = "Отбележете, ако е приложимо";

            // Act
            const { getByRole } = renderWithLocalization(
                <NkrCheckbox
                    description={description}
                    label={label}
                    name={fieldName}
                />,
            );

            // Assert
            expect(getByRole("checkbox")).toHaveAccessibleDescription(
                description,
            );
        });

        it("conveys required-ness when only the mark is requested", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrCheckbox label={label} name={fieldName} showRequiredMark />,
            );

            // Assert
            // Draft forms mark fields as expected without making them natively
            // required, so the announcement must not be gated on `required`.
            // jsdom drops the separating space that browsers keep in the name.
            const control = getByRole("checkbox");
            expect(control).not.toBeRequired();
            expect(control).toHaveAccessibleName(
                new RegExp(`^${label} ?задължително$`),
            );
        });
    });
});
