import { act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { NkrTextInput } from "@/components/forms/nkr-input";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { validationErrorForField } from "@/tests/component/field-error-fixture";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = "Име на концесията";
const fieldName = "concessionName";
const placeholder = "office@example.bg";
const characterLimit = 20;
const shortText = "Плевен";
const tooLongText = "Концесия за строителство на пристанище";

function counterText(length: number) {
    return `${length}/${characterLimit}`;
}

describe("NkrTextInput accessibility", () => {
    describe("success", () => {
        it("has no violations with a label", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrTextInput label={label} name={fieldName} />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("has no violations while showing a validation error", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrTextInput
                    label={label}
                    name={fieldName}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("associates the label with the input", async () => {
            // Arrange & Act
            const { getByLabelText } = renderWithLocalization(
                <NkrTextInput label={label} name={fieldName} />,
            );

            // Assert
            expect(getByLabelText(label)).toBeInTheDocument();
        });

        it("marks a required input with the native attribute", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrTextInput label={label} name={fieldName} required />,
            );

            // Assert
            expect(getByRole("textbox")).toBeRequired();
        });

        it("keeps the required asterisk out of the accessible name", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrTextInput label={label} name={fieldName} required />,
            );

            // Assert
            expect(getByRole("textbox")).toHaveAccessibleName(label);
        });

        it("points the input at its error message and marks it invalid", async () => {
            // Arrange
            const { getByLabelText, getByRole } = renderWithLocalization(
                <NkrTextInput
                    label={label}
                    name={fieldName}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Act
            const input = getByLabelText(label);
            const error = getByRole("alert");

            // Assert
            expect(input).toBeInvalid();
            expect(input).toHaveAccessibleDescription(error.textContent ?? "");
        });

        it("exposes the description to assistive technology", async () => {
            // Arrange
            const description = "Както е вписано в решението";

            // Act
            const { getByLabelText } = renderWithLocalization(
                <NkrTextInput
                    description={description}
                    label={label}
                    name={fieldName}
                />,
            );

            // Assert
            expect(getByLabelText(label)).toHaveAccessibleDescription(
                description,
            );
        });

        it("shows the placeholder on an editable input", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrTextInput
                    label={label}
                    name={fieldName}
                    placeholder={placeholder}
                />,
            );

            // Assert
            expect(getByRole("textbox")).toHaveAttribute(
                "placeholder",
                placeholder,
            );
        });

        it.each([
            ["disabled", { disabled: true }],
            ["read-only", { readOnly: true }],
        ])("hides the placeholder on a %s input", async (_, lockProps) => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrTextInput
                    label={label}
                    name={fieldName}
                    placeholder={placeholder}
                    {...lockProps}
                />,
            );

            // Assert
            expect(getByRole("textbox")).toHaveAttribute("placeholder", " ");
        });

        it("hides the placeholder on a disabled input with an end addon", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrTextInput
                    disabled
                    endAddon="EUR"
                    label={label}
                    name={fieldName}
                    placeholder={placeholder}
                />,
            );

            // Assert
            expect(getByRole("textbox")).toHaveAttribute("placeholder", " ");
        });

        it("conveys required-ness when only the mark is requested", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrTextInput
                    label={label}
                    name={fieldName}
                    showRequiredMark
                />,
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

describe("NkrTextInput character count", () => {
    describe("success", () => {
        it("has no violations with a character limit", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrTextInput
                    characterLimit={characterLimit}
                    defaultValue={shortText}
                    label={label}
                    name={fieldName}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("shows no counter without a character limit", async () => {
            // Arrange & Act
            const { queryByText } = renderWithLocalization(
                <NkrTextInput
                    defaultValue={shortText}
                    label={label}
                    name={fieldName}
                />,
            );

            // Assert
            expect(queryByText(/^\d+\/\d+$/)).not.toBeInTheDocument();
        });

        it("counts a controlled value against the limit", async () => {
            // Arrange & Act
            const { getByText } = renderWithLocalization(
                <NkrTextInput
                    characterLimit={characterLimit}
                    label={label}
                    name={fieldName}
                    onChange={() => {}}
                    value={shortText}
                />,
            );

            // Assert
            expect(getByText(counterText(shortText.length))).toBeVisible();
        });

        it("follows typing in an uncontrolled input", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, getByText } = renderWithLocalization(
                <NkrTextInput
                    characterLimit={characterLimit}
                    label={label}
                    name={fieldName}
                />,
            );

            // Act
            await user.type(getByRole("textbox"), shortText);

            // Assert
            expect(getByText(counterText(shortText.length))).toBeVisible();
        });

        it("lets the text run over the limit and flags the counter", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, getByText } = renderWithLocalization(
                <NkrTextInput
                    characterLimit={characterLimit}
                    label={label}
                    name={fieldName}
                />,
            );
            const input = getByRole("textbox");

            // Act
            await user.type(input, tooLongText);

            // Assert
            expect(input).toHaveValue(tooLongText);
            expect(input).not.toHaveAttribute("maxlength");
            expect(
                getByText(counterText(tooLongText.length)).parentElement,
            ).toHaveAttribute("data-over-limit", "true");
        });

        it("leaves the counter unflagged at exactly the limit", async () => {
            // Arrange
            const textAtLimit = tooLongText.slice(0, characterLimit);

            // Act
            const { getByText } = renderWithLocalization(
                <NkrTextInput
                    characterLimit={characterLimit}
                    defaultValue={textAtLimit}
                    label={label}
                    name={fieldName}
                />,
            );

            // Assert
            expect(
                getByText(counterText(characterLimit)).parentElement,
            ).not.toHaveAttribute("data-over-limit");
        });

        it("returns to the default value's length when the form is reset", async () => {
            // Arrange
            const user = userEvent.setup();
            const { container, getByRole, findByText } = renderWithLocalization(
                <form>
                    <NkrTextInput
                        characterLimit={characterLimit}
                        defaultValue={shortText}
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
                await findByText(counterText(shortText.length)),
            ).toBeVisible();
        });

        it("keeps following typing after an end addon replaces the input", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, getByText, rerender } = renderWithLocalization(
                <NkrTextInput
                    characterLimit={characterLimit}
                    label={label}
                    name={fieldName}
                />,
            );
            rerender(
                <NkrTextInput
                    characterLimit={characterLimit}
                    endAddon=".pdf"
                    label={label}
                    name={fieldName}
                />,
            );

            // Act
            await user.type(getByRole("textbox"), shortText);

            // Assert
            expect(getByText(counterText(shortText.length))).toBeVisible();
        });

        it("describes the input with the count in words", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrTextInput
                    characterLimit={characterLimit}
                    defaultValue={shortText}
                    label={label}
                    name={fieldName}
                />,
            );

            // Assert
            expect(getByRole("textbox")).toHaveAccessibleDescription(
                `Въведени символи: ${shortText.length} от максимум ${characterLimit}.`,
            );
        });

        it.each([
            ["disabled", { disabled: true }],
            ["read-only", { readOnly: true }],
        ])("shows no counter on a %s input", async (_, lockProps) => {
            // Arrange & Act
            const { queryByText } = renderWithLocalization(
                <NkrTextInput
                    characterLimit={characterLimit}
                    defaultValue={shortText}
                    label={label}
                    name={fieldName}
                    {...lockProps}
                />,
            );

            // Assert
            expect(
                queryByText(counterText(shortText.length)),
            ).not.toBeInTheDocument();
        });
    });
});
