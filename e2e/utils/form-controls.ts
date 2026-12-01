import { expect, type Locator, type Page } from "@playwright/test";

import {
    formatIsoCalendarDate,
    toCalendarDate,
} from "@/building-blocks/domain/calendar-date";

// Month names as the calendar shows them. Calendar dates are UTC midnights,
// so they are named in UTC.
const monthNames = Array.from({ length: 12 }, (_, monthIndex) =>
    new Intl.DateTimeFormat("bg-BG", { month: "long", timeZone: "UTC" }).format(
        new Date(Date.UTC(2000, monthIndex, 1)),
    ),
);

// The `dd.MM.yyyy` form the registry displays a date in, for the Bulgarian day
// the instant falls on: the browser runs in the registry's zone (see
// `playwright.config.ts`), wherever the suite itself runs.
export function formatRegistryDate(date: Date): string {
    const [year, month, day] = formatIsoCalendarDate(date).split("-");

    return `${day}.${month}.${year}`;
}

export async function answerNo(scope: Page | Locator, group: RegExp) {
    await scope
        .getByRole("group", { name: group })
        .getByRole("radio", { name: "Не", exact: true })
        .check();
}

export async function pickComboboxOption(
    page: Page,
    combobox: Locator,
    search: string,
    option: string | RegExp,
) {
    await combobox.click();
    await combobox.fill(search);
    await page.getByRole("option", { name: option, exact: true }).click();
}

// CPV and NUTS codes are chosen from a searchable tree in a dialog.
export async function pickNomenclatureCode(
    page: Page,
    trigger: Locator,
    code: string,
) {
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("searchbox").fill(code);
    await dialog.getByRole("radio", { name: new RegExp(`^${code} `) }).check();
    await dialog.getByRole("button", { name: "Избери" }).click();
    await expect(dialog).toBeHidden();
}

// The calendar opens on the month of its value, or on the current month when
// it has none, and stays open after a day is picked. It is stepped from the
// month it shows to the target and closed explicitly.
export async function pickCalendarDate(
    page: Page,
    trigger: Locator,
    date: Date,
) {
    const target = toCalendarDate(date);
    const targetYear = target.getUTCFullYear();
    const targetMonth = target.getUTCMonth();
    const month = monthNames[targetMonth];
    const day = String(target.getUTCDate()).padStart(2, "0");

    await trigger.click();
    const calendar = page
        .getByRole("dialog")
        .filter({ has: page.getByRole("grid") });
    const shownLabel =
        (await calendar.getByRole("grid").getAttribute("aria-label")) ?? "";
    const [shownMonthName, shownYear] = shownLabel.split(" ");
    const shownMonthIndex = monthNames.indexOf(shownMonthName);

    if (shownMonthIndex === -1 || !/^\d{4}$/.test(shownYear ?? "")) {
        throw new Error(`Unrecognised calendar label: "${shownLabel}"`);
    }

    const monthsAhead =
        (targetYear - Number(shownYear)) * 12 + targetMonth - shownMonthIndex;
    const stepButton = calendar.getByRole("button", {
        name: monthsAhead > 0 ? "Към следващия месец" : "Към предишния месец",
    });

    for (let step = 0; step < Math.abs(monthsAhead); step++) {
        await stepButton.click();
    }

    await calendar
        .getByRole("grid", { name: `${month} ${targetYear}` })
        .getByRole("gridcell", {
            name: new RegExp(`, ${day} ${month} ${targetYear}$`),
        })
        .click();
    await page.keyboard.press("Escape");
    await expect(calendar).toBeHidden();
}
