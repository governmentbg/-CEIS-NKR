import { describe, expect, it } from "vitest";

import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { validationErrorForField } from "@/tests/component/field-error-fixture";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = "Вид концедент";
const fieldName = "concedentType";
const options = [
    { value: "state", label: "Държавна" },
    { value: "municipal", label: "Общинска" },
];

describe("NkrRadioGroup accessibility", () => {
    describe("success", () => {
        it("has no violations with a legend and options", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrRadioGroup
                    label={label}
                    name={fieldName}
                    onValueChange={() => {}}
                    options={options}
                    value={null}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("has no violations while showing a validation error", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrRadioGroup
                    label={label}
                    name={fieldName}
                    onValueChange={() => {}}
                    options={options}
                    resultError={validationErrorForField(fieldName)}
                    value={null}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("names each radio from its option label", async () => {
            // Arrange & Act
            const { getAllByRole } = renderWithLocalization(
                <NkrRadioGroup
                    label={label}
                    name={fieldName}
                    onValueChange={() => {}}
                    options={options}
                    value={null}
                />,
            );

            // Assert
            const radios = getAllByRole("radio");
            expect(radios).toHaveLength(options.length);
            expect(radios[0]).toHaveAccessibleName(options[0].label);
        });

        it("describes the group by its error rather than each radio", async () => {
            // Arrange
            const { container, getByRole } = renderWithLocalization(
                <NkrRadioGroup
                    label={label}
                    name={fieldName}
                    onValueChange={() => {}}
                    options={options}
                    resultError={validationErrorForField(fieldName)}
                    value={null}
                />,
            );

            // Act
            const fieldset = container.querySelector("fieldset");
            const error = getByRole("alert");

            // Assert
            expect(fieldset?.getAttribute("aria-describedby")).toContain(
                error.id,
            );
        });

        it("conveys required-ness when only the mark is requested", async () => {
            // Arrange & Act
            const { container, getByRole } = renderWithLocalization(
                <NkrRadioGroup
                    label={label}
                    name={fieldName}
                    options={options}
                    showRequiredMark
                    value={null}
                    onValueChange={() => {}}
                />,
            );

            // Assert
            // Draft forms mark fields as expected without making them natively
            // required, so the announcement must not be gated on `required`.
            expect(getByRole("radiogroup")).not.toBeRequired();
            expect(container.querySelector("legend")?.textContent).toContain(
                "задължително",
            );
        });
    });
});
