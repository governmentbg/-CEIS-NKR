import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { validationErrorForField } from "@/tests/component/field-error-fixture";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const label = str.concessions.basicData.title;
const fieldName = "contractSignedOn";

describe("NkrDatePicker accessibility", () => {
    describe("success", () => {
        it("has no violations with a label", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrDatePicker label={label} name={fieldName} />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("has no violations while showing a validation error", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <NkrDatePicker
                    label={label}
                    name={fieldName}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("names the trigger by its label followed by its visible text, since a label cannot name a button", async () => {
            // Arrange
            const { container, getByRole } = renderWithLocalization(
                <NkrDatePicker
                    label={label}
                    name={fieldName}
                    value={new Date("2026-10-05T00:00:00.000Z")}
                />,
            );

            // Act
            const trigger = getByRole("button");
            const labelElement = container.querySelector("label");

            // Assert
            expect(labelElement?.id).toBeTruthy();
            expect(trigger).toHaveAccessibleName("Основни данни 05.10.2026");
        });

        it("announces required-ness rather than showing only an asterisk", async () => {
            // Arrange
            const { container } = renderWithLocalization(
                <NkrDatePicker label={label} name={fieldName} required />,
            );

            // Act
            const requiredMark = container.querySelector(
                "[data-slot=field-label-required]",
            );

            // Assert
            // The icon is decorative and hidden; the announcement comes from the
            // sibling screen-reader text. The separator matters too: without it
            // the accessible name runs into one word.
            expect(requiredMark?.getAttribute("aria-hidden")).toBe("true");
            expect(container.querySelector("label")?.textContent).toBe(
                "Основни данни задължително",
            );
        });

        it("marks the trigger invalid and describes it by the error", async () => {
            // Arrange
            const { getByRole } = renderWithLocalization(
                <NkrDatePicker
                    label={label}
                    name={fieldName}
                    resultError={validationErrorForField(fieldName)}
                />,
            );

            // Act
            const trigger = getByRole("button");
            const error = getByRole("alert");

            // Assert
            expect(trigger).toBeInvalid();
            expect(trigger).toHaveAccessibleDescription(
                error.textContent ?? "",
            );
        });
    });
});

describe("NkrDatePicker value", () => {
    // East of UTC, where a picked day's local midnight is still the previous
    // UTC day; in a UTC run the two coincide and the bug would go unseen.
    beforeEach(() => {
        vi.stubEnv("TZ", "Asia/Tokyo");
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    describe("success", () => {
        it("emits the picked day as UTC midnight", async () => {
            // Arrange
            const user = userEvent.setup();
            const onValueChange = vi.fn();
            const { getByRole, findByRole } = renderWithLocalization(
                <NkrDatePicker
                    label={label}
                    name={fieldName}
                    value={new Date("2026-10-05T00:00:00.000Z")}
                    onValueChange={onValueChange}
                />,
            );
            await user.click(getByRole("button"));

            // Act
            await user.click(
                await findByRole("button", { name: /15 октомври 2026/ }),
            );

            // Assert
            expect(onValueChange).toHaveBeenCalledWith(
                new Date("2026-10-15T00:00:00.000Z"),
            );
        });

        it("bounds the calendar by calendar dates west of UTC", async () => {
            // Arrange
            vi.stubEnv("TZ", "America/New_York");
            const user = userEvent.setup();
            const { getByRole, findByRole } = renderWithLocalization(
                <NkrDatePicker
                    label={label}
                    name={fieldName}
                    value={new Date("2026-10-05T00:00:00.000Z")}
                    maxDate={new Date("2026-10-10T00:00:00.000Z")}
                />,
            );

            // Act
            await user.click(getByRole("button"));

            // Assert
            expect(
                await findByRole("button", { name: /10 октомври 2026/ }),
            ).toBeEnabled();
            expect(
                await findByRole("button", { name: /11 октомври 2026/ }),
            ).toBeDisabled();
        });

        it("keeps the days a caller disables alongside the bounds", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole } = renderWithLocalization(
                <NkrDatePicker
                    label={label}
                    name={fieldName}
                    value={new Date("2026-10-05T00:00:00.000Z")}
                    maxDate={new Date("2026-10-10T00:00:00.000Z")}
                    calendarProps={{ disabled: new Date(2026, 9, 7) }}
                />,
            );

            // Act
            await user.click(getByRole("button"));

            // Assert
            expect(
                await findByRole("button", { name: /07 октомври 2026/ }),
            ).toBeDisabled();
            expect(
                await findByRole("button", { name: /08 октомври 2026/ }),
            ).toBeEnabled();
            expect(
                await findByRole("button", { name: /11 октомври 2026/ }),
            ).toBeDisabled();
        });

        it.each([
            ["a calendar date", "2026-10-05T00:00:00.000Z"],
            ["a Sofia-midnight instant", "2026-10-04T21:00:00.000Z"],
        ])("shows %s as the Bulgarian day it stands for", async (_, value) => {
            // Arrange
            const { getByRole, container } = renderWithLocalization(
                <NkrDatePicker
                    label={label}
                    name={fieldName}
                    value={new Date(value)}
                />,
            );

            // Act
            const trigger = getByRole("button");
            const hiddenInput = container.querySelector<HTMLInputElement>(
                `input[name=${fieldName}]`,
            );

            // Assert
            expect(trigger.textContent).toContain("05.10.2026");
            expect(hiddenInput?.value).toBe("2026-10-05");
        });
    });
});
