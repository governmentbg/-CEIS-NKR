import { describe, expect, it } from "vitest";

import { NkrCombobox } from "@/components/forms/nkr-combobox";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { validationErrorForField } from "@/tests/component/field-error-fixture";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = "Община";
const fieldName = "municipalityId";
const options = [
    { value: "sofia", label: "София" },
    { value: "varna", label: "Варна" },
];

describe("NkrCombobox accessibility", () => {
    describe("success", () => {
        it("has no violations with a label", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrCombobox
                    label={label}
                    name={fieldName}
                    options={options}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("has no violations while showing a validation error", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrCombobox
                    label={label}
                    name={fieldName}
                    options={options}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("names the combobox from its label", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrCombobox
                    label={label}
                    name={fieldName}
                    options={options}
                />,
            );

            // Assert
            expect(getByRole("combobox")).toHaveAccessibleName(label);
        });

        it("marks the combobox invalid and describes it by the error", async () => {
            // Arrange
            const { getByRole } = renderWithLocalization(
                <NkrCombobox
                    label={label}
                    name={fieldName}
                    options={options}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Act
            const combobox = getByRole("combobox");
            const error = getByRole("alert");

            // Assert
            expect(combobox).toBeInvalid();
            expect(combobox).toHaveAccessibleDescription(
                error.textContent ?? "",
            );
        });

        it("conveys required-ness when only the mark is requested", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrCombobox
                    label={label}
                    name={fieldName}
                    options={options}
                    showRequiredMark
                />,
            );

            // Assert
            // Draft forms mark fields as expected without making them natively
            // required, so the announcement must not be gated on `required`.
            // jsdom drops the separating space that browsers keep in the name.
            const control = getByRole("combobox");
            expect(control).not.toBeRequired();
            expect(control).toHaveAccessibleName(
                new RegExp(`^${label} ?задължително$`),
            );
        });
    });
});
