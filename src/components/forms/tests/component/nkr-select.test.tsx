import { describe, expect, it } from "vitest";

import { NkrSelect } from "@/components/forms/nkr-select";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { validationErrorForField } from "@/tests/component/field-error-fixture";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = "Статус";
const fieldName = "status";
const options = [
    { value: "draft", label: "Чернова" },
    { value: "open", label: "Открита" },
];

describe("NkrSelect accessibility", () => {
    describe("success", () => {
        it("has no violations with a label", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrSelect label={label} name={fieldName} options={options} />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("has no violations while showing a validation error", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrSelect
                    label={label}
                    name={fieldName}
                    options={options}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("names the trigger from its label", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrSelect label={label} name={fieldName} options={options} />,
            );

            // Assert
            expect(getByRole("combobox")).toHaveAccessibleName(label);
        });

        it("marks the trigger invalid and describes it by the error", async () => {
            // Arrange
            const { getByRole } = renderWithLocalization(
                <NkrSelect
                    label={label}
                    name={fieldName}
                    options={options}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Act
            const trigger = getByRole("combobox");
            const error = getByRole("alert");

            // Assert
            expect(trigger).toBeInvalid();
            expect(trigger).toHaveAccessibleDescription(
                error.textContent ?? "",
            );
        });

        it("conveys required-ness when only the mark is requested", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrSelect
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
