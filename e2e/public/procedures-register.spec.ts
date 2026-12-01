import { expect, test } from "@playwright/test";

import { expectNoAccessibilityViolations } from "../utils/axe";

const openSearchName = /ново търсене/i;

test.describe("public procedures register accessibility", () => {
    test("the register page has no accessibility violations", async ({
        page,
    }) => {
        // Arrange & Act
        await page.goto("/procedures");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

        // Assert
        await expectNoAccessibilityViolations(page);
    });

    test("the page names itself distinctly from the product", async ({
        page,
    }) => {
        // Arrange & Act
        await page.goto("/procedures");

        // Assert
        await expect(page).toHaveTitle(/Процедури\s+—\s+/);
    });

    test("the search dialog opens from the keyboard and returns focus on close", async ({
        page,
    }) => {
        // Arrange
        await page.goto("/procedures");
        const trigger = page.getByRole("button", { name: openSearchName });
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
        await page.goto("/procedures");
        await page.getByRole("button", { name: openSearchName }).click();
        await expect(page.getByRole("dialog")).toBeVisible();

        // Assert
        await expectNoAccessibilityViolations(page);
    });

    test("a seeded procedure is listed with its publication number", async ({
        page,
    }) => {
        // Arrange & Act
        await page.goto("/procedures");

        // Assert
        await expect(page.getByText("1117-9002/02.03.2026")).toBeVisible();
    });
});
