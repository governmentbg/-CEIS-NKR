import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useConfirmedSubmit } from "../../use-confirmed-submit";

type Confirmation = ReturnType<typeof useConfirmedSubmit>;

function renderForm(
    onSubmit: (submittedForm: HTMLFormElement) => void,
    isConfirmationRequired: boolean,
) {
    const latest: { current: Confirmation | null } = { current: null };

    function TestForm() {
        const confirmation = useConfirmedSubmit((event) => {
            event.preventDefault();
            onSubmit(event.currentTarget);
        }, isConfirmationRequired);
        latest.current = confirmation;

        return (
            <form aria-label="Test form" onSubmit={confirmation.onSubmit}>
                <button type="submit">Save</button>
            </form>
        );
    }

    const view = render(<TestForm />);
    const form = view.getByRole("form");

    return {
        form,
        confirmation: () => {
            if (!latest.current) {
                throw new Error("The test form has not rendered.");
            }

            return latest.current;
        },
    };
}

afterEach(() => {
    cleanup();
});

describe("useConfirmedSubmit", () => {
    describe("success", () => {
        it("submits at once when no confirmation is required", () => {
            // Arrange
            const onSubmit = vi.fn();
            const { form, confirmation } = renderForm(onSubmit, false);

            // Act
            fireEvent.submit(form);

            // Assert
            expect(onSubmit).toHaveBeenCalledOnce();
            expect(confirmation().isConfirmationOpen).toBe(false);
        });

        it("holds the submit back and opens the confirmation when one is required", () => {
            // Arrange
            const onSubmit = vi.fn();
            const { form, confirmation } = renderForm(onSubmit, true);

            // Act
            fireEvent.submit(form);

            // Assert
            expect(onSubmit).not.toHaveBeenCalled();
            expect(confirmation().isConfirmationOpen).toBe(true);
        });

        it("replays the held submit on the same form once confirmed", () => {
            // Arrange
            const onSubmit = vi.fn();
            const { form, confirmation } = renderForm(onSubmit, true);
            fireEvent.submit(form);

            // Act
            act(() => confirmation().confirm());

            // Assert
            expect(onSubmit).toHaveBeenCalledExactlyOnceWith(form);
            expect(confirmation().isConfirmationOpen).toBe(false);
        });

        it("asks again on the next submit after a confirmed one", () => {
            // Arrange
            const onSubmit = vi.fn();
            const { form, confirmation } = renderForm(onSubmit, true);
            fireEvent.submit(form);
            act(() => confirmation().confirm());

            // Act
            fireEvent.submit(form);

            // Assert
            expect(onSubmit).toHaveBeenCalledOnce();
            expect(confirmation().isConfirmationOpen).toBe(true);
        });

        it("drops the held submit when the confirmation is cancelled", () => {
            // Arrange
            const onSubmit = vi.fn();
            const { form, confirmation } = renderForm(onSubmit, true);
            fireEvent.submit(form);

            // Act
            act(() => confirmation().cancel());

            // Assert
            expect(onSubmit).not.toHaveBeenCalled();
            expect(confirmation().isConfirmationOpen).toBe(false);
        });
    });
});
