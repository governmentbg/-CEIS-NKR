import { expect, test as setup } from "@playwright/test";

import { concedentOfficer } from "../data/concedent-officer";

// Through the form rather than `/api/auth/sign-in/email`: the production server
// rate-limits that endpoint to three requests per ten seconds, while the Server
// Action behind the form is what users actually go through.
setup("sign in as the seeded concedent officer", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Имейл").fill(concedentOfficer.email);
    await page.getByLabel("Парола").fill(concedentOfficer.password);
    await page.getByRole("button", { name: "Вход" }).click();

    await expect(page).toHaveURL(
        new RegExp(`/concedent/${concedentOfficer.organizationId}`),
    );

    await page.context().storageState({ path: concedentOfficer.storageState });
});
