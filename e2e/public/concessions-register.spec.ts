import { expect, test } from "@playwright/test";

import { expectNoAccessibilityViolations } from "../utils/axe";

test.describe("public concessions register accessibility", () => {
    test("the register page has no accessibility violations", async ({
        page,
    }) => {
        // Arrange & Act
        await page.goto("/concessions");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

        // Assert
        await expectNoAccessibilityViolations(page);
    });

    test("the page names itself distinctly from the product", async ({
        page,
    }) => {
        // Arrange & Act
        await page.goto("/concessions");

        // Assert
        await expect(page).toHaveTitle(/Концесии\s+—\s+/);
    });

    test("a seeded concession is listed with its publication number", async ({
        page,
    }) => {
        // Arrange & Act
        await page.goto("/concessions");

        // Assert
        await expect(page.getByText("2257-9001/02.03.2026")).toBeVisible();
    });

    test("the search dialog traps focus and returns it on close", async ({
        page,
    }) => {
        // Arrange
        await page.goto("/concessions");
        const trigger = page.getByRole("button", {
            name: /разширено търсене/i,
        });
        await trigger.focus();

        // Act
        await trigger.press("Enter");
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();

        // Assert
        await expect(
            dialog.locator(":focus"),
            "focus should move into the dialog when it opens",
        ).toHaveCount(1);

        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(
            trigger,
            "focus should return to the trigger when the dialog closes",
        ).toBeFocused();
    });

    test("the open search dialog has no accessibility violations", async ({
        page,
    }) => {
        // Arrange
        await page.goto("/concessions");
        await page.getByRole("button", { name: /разширено търсене/i }).click();
        await expect(page.getByRole("dialog")).toBeVisible();

        // Assert
        await expectNoAccessibilityViolations(page);
    });
});
