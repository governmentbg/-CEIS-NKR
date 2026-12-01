import { act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { validationErrorForField } from "@/tests/component/field-error-fixture";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = "Кратко описание";
const fieldName = "subjectShortDescription";
const characterLimit = 30;
const multilineText = "Първи ред\nВтори ред";
const tooLongText = "Строителство и експлоатация на пристанищен терминал";

function counterText(length: number) {
    return `${length}/${characterLimit}`;
}

describe("NkrTextarea accessibility", () => {
    describe("success", () => {
        it("has no violations with a label", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrTextarea label={label} name={fieldName} />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("has no violations while showing a validation error", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrTextarea
                    label={label}
                    name={fieldName}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("names the textarea from its label", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrTextarea label={label} name={fieldName} />,
            );

            // Assert
            expect(getByRole("textbox")).toHaveAccessibleName(label);
        });

        it("points the textarea at its error message and marks it invalid", async () => {
            // Arrange
            const { getByRole } = renderWithLocalization(
                <NkrTextarea
                    label={label}
                    name={fieldName}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Act
            const textarea = getByRole("textbox");
            const error = getByRole("alert");

            // Assert
            expect(textarea).toBeInvalid();
            expect(textarea).toHaveAccessibleDescription(
                error.textContent ?? "",
            );
        });

        it("conveys required-ness when only the mark is requested", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrTextarea label={label} name={fieldName} showRequiredMark />,
            );

            // Assert
            // Draft forms mark fields as expected without making them natively
            // required, so the announcement must not be gated on `required`.
            // jsdom drops the separating space that browsers keep in the name.
            const control = getByRole("textbox");
            expect(control).not.toBeRequired();
            expect(control).toHaveAccessibleName(
                new RegExp(`^${label} ?задължително$`),
            );
        });
    });
});

describe("NkrTextarea character count", () => {
    describe("success", () => {
        it("has no violations with a character limit", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrTextarea
                    characterLimit={characterLimit}
                    defaultValue={multilineText}
                    label={label}
                    name={fieldName}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("counts a line break of a controlled value as one character", async () => {
            // Arrange & Act
            const { getByText } = renderWithLocalization(
                <NkrTextarea
                    characterLimit={characterLimit}
                    label={label}
                    name={fieldName}
                    onChange={() => {}}
                    value={multilineText}
                />,
            );

            // Assert
            expect(getByText(counterText(multilineText.length))).toBeVisible();
        });

        it("follows typing over the limit in an uncontrolled textarea", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, getByText } = renderWithLocalization(
                <NkrTextarea
                    characterLimit={characterLimit}
                    label={label}
                    name={fieldName}
                />,
            );
            const textarea = getByRole("textbox");

            // Act
            await user.type(textarea, tooLongText);

            // Assert
            expect(textarea).toHaveValue(tooLongText);
            expect(
                getByText(counterText(tooLongText.length)).parentElement,
            ).toHaveAttribute("data-over-limit", "true");
        });

        it("counts the restored value, its line breaks normalized, when the form is reset", async () => {
            // Arrange
            const user = userEvent.setup();
            const storedText = multilineText.replace("\n", "\r\n");
            const { container, getByRole, findByText } = renderWithLocalization(
                <form>
                    <NkrTextarea
                        characterLimit={characterLimit}
                        defaultValue={storedText}
                        label={label}
                        name={fieldName}
                    />
                </form>,
            );
            await user.type(getByRole("textbox"), tooLongText);

            // Act
            act(() => container.querySelector("form")?.reset());

            // Assert
            expect(
                await findByText(counterText(multilineText.length)),
            ).toBeVisible();
        });

        it("describes the textarea with the count in words", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrTextarea
                    characterLimit={characterLimit}
                    defaultValue={multilineText}
                    label={label}
                    name={fieldName}
                />,
            );

            // Assert
            expect(getByRole("textbox")).toHaveAccessibleDescription(
                `Въведени символи: ${multilineText.length} от максимум ${characterLimit}.`,
            );
        });
    });
});
