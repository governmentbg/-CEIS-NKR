import { describe, expect, it } from "vitest";

import { NkrDocumentDrop } from "@/components/forms/nkr-document-drop";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { validationErrorForField } from "@/tests/component/field-error-fixture";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = "Концесионен договор";
const fieldName = "contractDocumentId";
const scopeId = "00000000-0000-0000-0000-000000000001";
const multiplePrompt = "Изберете файлове или ги плъзнете тук";

describe("NkrDocumentDrop accessibility", () => {
    describe("success", () => {
        it("has no violations with a label", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrDocumentDrop
                    label={label}
                    name={fieldName}
                    onUploadedAction={() => {}}
                    scopeId={scopeId}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("has no violations while showing a validation error", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrDocumentDrop
                    label={label}
                    name={fieldName}
                    onUploadedAction={() => {}}
                    resultError={validationErrorForField(fieldName)}
                    scopeId={scopeId}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("names the keyboard-reachable button from the label and the prompt", async () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <NkrDocumentDrop
                    label={label}
                    name={fieldName}
                    onUploadedAction={() => {}}
                    scopeId={scopeId}
                />,
            );

            // Assert
            const accessibleName =
                getByRole("button").getAttribute("aria-labelledby");
            expect(accessibleName?.split(" ")).toHaveLength(2);
        });

        it("keeps the file input out of the tab order and still names it", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrDocumentDrop
                    label={label}
                    name={fieldName}
                    onUploadedAction={() => {}}
                    scopeId={scopeId}
                />,
            );

            // Assert
            const fileInput = container.querySelector('input[type="file"]');
            expect(fileInput?.getAttribute("tabindex")).toBe("-1");
            // Named as well as hidden: `aria-hidden` alone would satisfy axe
            // while leaving the control unnamed for anything that reaches it.
            expect(fileInput?.getAttribute("aria-label")).toBeTruthy();
        });

        it("takes a single file unless asked for several", () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrDocumentDrop
                    label={label}
                    name={fieldName}
                    onUploadedAction={() => {}}
                    scopeId={scopeId}
                />,
            );

            // Assert
            const fileInput = container.querySelector('input[type="file"]');
            expect(fileInput).not.toHaveAttribute("multiple");
        });

        it("limits the file picker to PDF, DOC and DOCX by default, as the default hint says", () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrDocumentDrop
                    label={label}
                    name={fieldName}
                    onUploadedAction={() => {}}
                    scopeId={scopeId}
                />,
            );

            // Assert
            const fileInput = container.querySelector('input[type="file"]');
            expect(fileInput?.getAttribute("accept")?.split(",")).toEqual([
                "application/pdf",
                "application/msword",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ]);
        });

        it("lets the file picker select several files in multiple mode and says so in the prompt", () => {
            // Arrange & Act
            const { container, getByRole } = renderWithLocalization(
                <NkrDocumentDrop
                    label={label}
                    multiple
                    name={fieldName}
                    onUploadedAction={() => {}}
                    scopeId={scopeId}
                />,
            );

            // Assert
            const fileInput = container.querySelector('input[type="file"]');
            expect(fileInput).toHaveAttribute("multiple");
            expect(
                getByRole("button", { name: `${label} ${multiplePrompt}` }),
            ).toBeInTheDocument();
        });

        it("marks the button invalid and describes it by the error", async () => {
            // Arrange
            const { getByRole } = renderWithLocalization(
                <NkrDocumentDrop
                    label={label}
                    name={fieldName}
                    onUploadedAction={() => {}}
                    resultError={validationErrorForField(fieldName)}
                    scopeId={scopeId}
                />,
            );

            // Act
            const button = getByRole("button");
            const error = getByRole("alert");

            // Assert
            expect(button).toBeInvalid();
            expect(button.getAttribute("aria-describedby")).toContain(error.id);
        });
    });
});
