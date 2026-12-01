import { describe, expect, it } from "vitest";

import { NkrMultiCombobox } from "@/components/forms/nkr-multi-combobox";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = "CPV допълнителни кодове";
const fieldName = "additionalCpvCodes";
const options = [
    { value: "45000000", label: "Строителни и монтажни работи" },
    { value: "48000000", label: "Софтуерни пакети" },
];

describe("NkrMultiCombobox accessibility", () => {
    describe("success", () => {
        it("has no violations with a label", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrMultiCombobox
                    label={label}
                    name={fieldName}
                    options={options}
                    values={[]}
                    onValuesChange={() => {}}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("conveys required-ness when only the mark is requested", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrMultiCombobox
                    label={label}
                    name={fieldName}
                    options={options}
                    values={[]}
                    onValuesChange={() => {}}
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
