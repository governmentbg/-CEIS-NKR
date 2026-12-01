import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { NkrDateTimePicker } from "@/components/forms/nkr-date-time-picker";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { validationErrorForField } from "@/tests/component/field-error-fixture";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const dateLabel = str.concessions.basicData.title;
const fieldName = "offerDeadline";

describe("NkrDateTimePicker accessibility", () => {
    describe("success", () => {
        it("has no violations with a date label", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrDateTimePicker dateLabel={dateLabel} name={fieldName} />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("has no violations while showing a validation error", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrDateTimePicker
                    dateLabel={dateLabel}
                    name={fieldName}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("labels the time input even when no time label is supplied", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrDateTimePicker dateLabel={dateLabel} name={fieldName} />,
            );

            // Assert
            // A textbox rather than a native time input: the time is typed and
            // normalized so the 24-hour format does not follow the browser
            // locale. Queried by role so it survives that kind of change.
            expect(getByRole("textbox")).toHaveAccessibleName("Час");
        });

        it("points both halves at the composite error message", async () => {
            // Arrange
            const { getByRole } = renderWithLocalization(
                <NkrDateTimePicker
                    dateLabel={dateLabel}
                    name={fieldName}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Act
            const error = getByRole("alert");
            const trigger = getByRole("button");
            const timeInput = getByRole("textbox");

            // Assert
            expect(trigger.getAttribute("aria-describedby")).toContain(
                error.id,
            );
            expect(timeInput.getAttribute("aria-describedby")).toContain(
                error.id,
            );
        });

        it("gives the date half an id distinct from the composite error id", async () => {
            // Arrange
            const { getByRole } = renderWithLocalization(
                <NkrDateTimePicker
                    dateLabel={dateLabel}
                    id="deadline"
                    name={fieldName}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Act
            const error = getByRole("alert");
            const trigger = getByRole("button");

            // Assert
            expect(error.id).toBe("deadline-error");
            expect(trigger.id).toBe("deadline-date");
        });
    });
});
