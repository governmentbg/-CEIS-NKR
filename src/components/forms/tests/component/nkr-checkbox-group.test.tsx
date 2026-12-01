import { describe, expect, it } from "vitest";

import { NkrCheckboxGroup } from "@/components/forms/nkr-checkbox-group";
import { NkrForm } from "@/components/forms/nkr-form";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { validationErrorForField } from "@/tests/component/field-error-fixture";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = "Вид на обекта";
const fieldName = "constructionSubTypes";
const options = [
    { value: "roads", label: "Пътища" },
    { value: "ports", label: "Пристанища" },
];

describe("NkrCheckboxGroup accessibility", () => {
    describe("success", () => {
        it("has no violations with a legend and options", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrCheckboxGroup
                    label={label}
                    name={fieldName}
                    onValuesChange={() => {}}
                    options={options}
                    values={[]}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("has no violations while showing a validation error", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrCheckboxGroup
                    label={label}
                    name={fieldName}
                    onValuesChange={() => {}}
                    options={options}
                    resultError={validationErrorForField(fieldName)}
                    values={[]}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("conveys required-ness in the legend rather than by the asterisk alone", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrCheckboxGroup
                    label={label}
                    name={fieldName}
                    onValuesChange={() => {}}
                    options={options}
                    required
                    values={[]}
                />,
            );

            // Assert
            const legend = container.querySelector("legend");
            expect(legend?.textContent).toContain("задължително");
        });

        it("does not mark the individual boxes required", async () => {
            // Arrange & Act
            const { getAllByRole } = renderWithLocalization(
                <NkrCheckboxGroup
                    label={label}
                    name={fieldName}
                    onValuesChange={() => {}}
                    options={options}
                    required
                    values={[]}
                />,
            );

            // Assert
            for (const checkbox of getAllByRole("checkbox")) {
                expect(checkbox).not.toBeRequired();
            }
        });

        it("describes the group by its error instead of each checkbox", async () => {
            // Arrange
            const { container, getByRole } = renderWithLocalization(
                <NkrCheckboxGroup
                    label={label}
                    name={fieldName}
                    onValuesChange={() => {}}
                    options={options}
                    resultError={validationErrorForField(fieldName)}
                    values={[]}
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

        it("renders a form-level error once, not once per option", async () => {
            // Arrange & Act
            const { getAllByRole } = renderWithLocalization(
                <NkrForm error={validationErrorForField(fieldName)}>
                    <NkrCheckboxGroup
                        label={label}
                        name={fieldName}
                        onValuesChange={() => {}}
                        options={options}
                        values={[]}
                    />
                </NkrForm>,
            );

            // Assert
            expect(getAllByRole("alert")).toHaveLength(1);
        });

        it("stays silent about required-ness when the field is not required", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrCheckboxGroup
                    label={label}
                    name={fieldName}
                    onValuesChange={() => {}}
                    options={options}
                    values={[]}
                />,
            );

            // Assert
            expect(
                container.querySelector("legend")?.textContent,
            ).not.toContain("задължително");
        });

        it("conveys required-ness when only the mark is requested", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrCheckboxGroup
                    label={label}
                    name={fieldName}
                    onValuesChange={() => {}}
                    options={options}
                    showRequiredMark
                    values={[]}
                />,
            );

            // Assert
            // The publication forms mark fields as expected without making them
            // natively required, so the text must not be gated on `required`.
            expect(container.querySelector("legend")?.textContent).toContain(
                "задължително",
            );
        });
    });
});
