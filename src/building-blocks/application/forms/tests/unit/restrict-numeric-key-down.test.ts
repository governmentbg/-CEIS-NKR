import { describe, expect, it, vi } from "vitest";

import { restrictNumericKeyDown } from "../../restrict-numeric-key-down";

function createEvent(
    key: string,
    value: string,
    modifiers?: {
        readonly ctrlKey?: boolean;
        readonly metaKey?: boolean;
        readonly selectionStart?: number;
        readonly selectionEnd?: number;
    },
) {
    return {
        key,
        ctrlKey: modifiers?.ctrlKey ?? false,
        metaKey: modifiers?.metaKey ?? false,
        currentTarget: {
            value,
            selectionStart: modifiers?.selectionStart,
            selectionEnd: modifiers?.selectionEnd,
        },
        preventDefault: vi.fn(),
    };
}

describe("restrictNumericKeyDown", () => {
    describe("success", () => {
        it("allows a digit key", () => {
            // Arrange
            const event = createEvent("7", "12");

            // Act
            restrictNumericKeyDown(event);

            // Assert
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it("blocks a letter key", () => {
            // Arrange
            const event = createEvent("e", "12");

            // Act
            restrictNumericKeyDown(event);

            // Assert
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it("blocks a dot when decimals are not allowed", () => {
            // Arrange
            const event = createEvent(".", "12");

            // Act
            restrictNumericKeyDown(event);

            // Assert
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it("allows a dot when decimals are allowed and none is typed yet", () => {
            // Arrange
            const event = createEvent(".", "12");

            // Act
            restrictNumericKeyDown(event, { allowDecimal: true });

            // Assert
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it("allows a comma when decimals are allowed and none is typed yet", () => {
            // Arrange
            const event = createEvent(",", "12");

            // Act
            restrictNumericKeyDown(event, { allowDecimal: true });

            // Assert
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it("blocks a second decimal separator", () => {
            // Arrange
            const event = createEvent(",", "12.5");

            // Act
            restrictNumericKeyDown(event, { allowDecimal: true });

            // Assert
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it("allows Backspace regardless of decimal support", () => {
            // Arrange
            const event = createEvent("Backspace", "12");

            // Act
            restrictNumericKeyDown(event);

            // Assert
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it("allows a Ctrl+V paste shortcut", () => {
            // Arrange
            const event = createEvent("v", "12", { ctrlKey: true });

            // Act
            restrictNumericKeyDown(event);

            // Assert
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it("allows a Cmd+A select-all shortcut", () => {
            // Arrange
            const event = createEvent("a", "12", { metaKey: true });

            // Act
            restrictNumericKeyDown(event);

            // Assert
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it("blocks a minus sign when negatives are not allowed", () => {
            // Arrange
            const event = createEvent("-", "");

            // Act
            restrictNumericKeyDown(event);

            // Assert
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it("allows a minus sign when negatives are allowed and the value is empty", () => {
            // Arrange
            const event = createEvent("-", "");

            // Act
            restrictNumericKeyDown(event, { allowNegative: true });

            // Assert
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it("blocks a minus sign typed after existing digits", () => {
            // Arrange
            const event = createEvent("-", "12");

            // Act
            restrictNumericKeyDown(event, { allowNegative: true });

            // Assert
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it("blocks a second minus sign", () => {
            // Arrange
            const event = createEvent("-", "-12");

            // Act
            restrictNumericKeyDown(event, { allowNegative: true });

            // Assert
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it("allows a decimal separator that would replace the fully selected value", () => {
            // Arrange
            const event = createEvent(".", "12.5", {
                selectionStart: 0,
                selectionEnd: 4,
            });

            // Act
            restrictNumericKeyDown(event, { allowDecimal: true });

            // Assert
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it("blocks a decimal separator that is outside the current selection", () => {
            // Arrange
            const event = createEvent(".", "12.5", {
                selectionStart: 0,
                selectionEnd: 2,
            });

            // Act
            restrictNumericKeyDown(event, { allowDecimal: true });

            // Assert
            expect(event.preventDefault).toHaveBeenCalled();
        });
    });
});
