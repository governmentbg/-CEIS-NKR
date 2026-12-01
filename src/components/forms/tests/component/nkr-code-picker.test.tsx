import { describe, expect, it } from "vitest";

import { NkrCpvPicker } from "@/components/forms/nkr-code-picker";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = "CPV основен код";
const fieldName = "mainCpvCode";

describe("NkrCpvPicker accessibility", () => {
    describe("success", () => {
        it("has no violations with a label", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrCpvPicker
                    label={label}
                    name={fieldName}
                    value={null}
                    onValueChange={() => {}}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("conveys required-ness when only the mark is requested", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrCpvPicker
                    label={label}
                    name={fieldName}
                    value={null}
                    onValueChange={() => {}}
                    showRequiredMark
                />,
            );

            // Assert
            // The trigger is a button, which cannot carry `required`, so the
            // label text is the only way required-ness reaches assistive tech.
            // jsdom drops the separating space that browsers keep in the name.
            expect(getByRole("button")).toHaveAccessibleName(
                new RegExp(`^${label} ?задължително$`),
            );
        });
    });
});
