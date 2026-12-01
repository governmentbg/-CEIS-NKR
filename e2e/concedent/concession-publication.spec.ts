import type { Page } from "@playwright/test";

import { concedentOfficer } from "../data/concedent-officer";
import { seedZuchkConcessionDocuments } from "../data/seed-publication-gates";
import { expect, test } from "../utils/fixtures";
import {
    answerNo,
    pickCalendarDate,
    pickComboboxOption,
    pickNomenclatureCode,
} from "../utils/form-controls";

const concessionName = "E2E концесия за морски плаж Варна";

// Under ЗУЧК the basic-data page asks only for the point on the map; the name
// was given when the concession was created.
async function fillBasicData(page: Page) {
    await page.getByLabel(/Географска ширина/).fill("43.2048");
    await page.getByLabel(/Географска дължина/).fill("27.9265");
}

async function goToNextFormStep(page: Page) {
    const currentUrl = page.url();
    await page.getByRole("button", { name: "Напред" }).click();
    await page.waitForURL((url) => url.toString() !== currentUrl);
}

// Answers everything the concedent profile and the register do not bind,
// choosing "no" wherever it keeps further fields from appearing.
async function fillAwardNotice(page: Page) {
    const today = new Date();

    await page
        .getByLabel(/1\.2\.1 Наименование на органа/)
        .fill("Министърът на туризма");

    await goToNextFormStep(page);
    await page
        .getByLabel(/2\.2\.1\.1 Задължителни дейности/)
        .fill(
            "Поддържане на чистотата и осигуряване на водноспасителна дейност.",
        );
    await page
        .getByLabel(/2\.2\.1\.2 Услуга, възложена/)
        .fill("Отдаване под наем на плажни принадлежности");
    await page
        .getByLabel(/^2\.2\.1\.3 Кратко описание на предмета на концесията/)
        .fill(
            "Предоставяне на концесия за услуга върху морски плаж, включително поддържане и охрана.",
        );
    await pickComboboxOption(
        page,
        page.getByRole("combobox", { name: /^Област/ }),
        "Варна",
        "Варна",
    );
    await pickComboboxOption(
        page,
        page.getByRole("combobox", { name: /^Община/ }),
        "Варна",
        "Варна",
    );
    await pickComboboxOption(
        page,
        page.getByRole("combobox", { name: /^Населено място/ }),
        "Варна",
        /^гр\.\s+Варна$/,
    );
    await pickNomenclatureCode(
        page,
        page.getByRole("button", { name: /^Код по NUTS/ }),
        "BG331",
    );
    await page
        .getByLabel(/^2\.2\.2\.9 Кратко описание на обекта на концесията/)
        .fill("Морски плаж с прилежаща територия.");
    await page
        .getByLabel(/^2\.2\.2\.10 Територия на концесията/)
        .fill("Поземлен имот с площ 12 500 кв. м");
    await page
        .getByLabel(/2\.2\.2\.1 Наименование на морския плаж/)
        .fill("Морски плаж Варна – Централен");
    await page.getByLabel(/2\.2\.2\.4 Обща площ/).fill("12500");
    await page.getByLabel(/2\.2\.2\.5 Активна плажна площ/).fill("8000");
    await page
        .getByLabel(/2\.2\.2\.6 Ширина на прилежащата акватория/)
        .fill("200");
    await page
        .getByRole("group", { name: /^2\.2\.2\.7/ })
        .getByRole("radio", {
            name: "Не – обектът на концесията не включва принадлежности",
        })
        .check();
    await answerNo(page, /^2\.2\.2\.8/);

    await goToNextFormStep(page);
    const decisionNumbers = page.getByRole("textbox", {
        name: "Номер на решението задължително",
        exact: true,
    });
    const decisionDates = page.getByRole("button", {
        name: /^Дата на решението задължително /,
    });
    const gazetteIssueNumbers = page.getByRole("textbox", {
        name: "Обнародвано в Държавен вестник № задължително",
        exact: true,
    });
    const gazetteIssueDates = page.getByRole("button", {
        name: /^Обнародвано в Държавен вестник от дата задължително /,
    });
    await decisionNumbers.nth(0).fill("РД-01-100");
    await pickCalendarDate(page, decisionDates.nth(0), today);
    await gazetteIssueNumbers.nth(0).fill("14");
    await pickCalendarDate(page, gazetteIssueDates.nth(0), today);
    await decisionNumbers.nth(1).fill("РД-02-14-1120");
    await pickCalendarDate(page, decisionDates.nth(1), today);
    await gazetteIssueNumbers.nth(1).fill("52");
    await pickCalendarDate(page, gazetteIssueDates.nth(1), today);
    await page.getByLabel(/3\.3 Брой подадени оферти/).fill("2");
    await page
        .getByLabel(/^Критерий задължително/)
        .fill("Размер на концесионното възнаграждение");
    await page.getByLabel(/^Относителна тежест/).fill("100");
    await page
        .getByRole("group", { name: /^3\.5/ })
        .getByRole("radio", {
            name: "Класираният на първо място участник в процедурата",
        })
        .check();

    await goToNextFormStep(page);
    await page
        .getByLabel(/^4\.1\.1 Име\/наименование/)
        .fill("Морски плажове ЕООД");
    await page.getByLabel(/^4\.1\.1\.1 ЕИК/).fill("ЕИК 205123456");
    await pickComboboxOption(
        page,
        page.getByRole("combobox", { name: /^Националност/ }),
        "Бълг",
        "България",
    );
    await page
        .getByRole("group", { name: /^4\.1\.2/ })
        .getByRole("radio", { name: "Самостоятелно" })
        .check();
    await page.getByLabel(/^Име задължително/).fill("Иван Петров");
    await answerNo(page, /^4\.1\.4\.1/);
    await answerNo(page, /^4\.1\.4\.2/);
    await answerNo(page, /^4\.1\.5/);

    await goToNextFormStep(page);
    await page
        .getByRole("group", { name: /^4\.2\.1/ })
        .getByRole("radio", { name: "Участника, определен за концесионер" })
        .check();
    await pickCalendarDate(
        page,
        page.getByRole("button", { name: /^4\.2\.2 Дата на сключване/ }),
        today,
    );
    await page
        .getByRole("group", { name: /^4\.2\.3/ })
        .getByRole("radio", { name: "Не са предвидени" })
        .check();
    await pickCalendarDate(
        page,
        page.getByRole("button", { name: /^4\.2\.4 Дата на влизане в сила/ }),
        today,
    );

    await goToNextFormStep(page);
    await page.getByLabel(/^4\.3\.1 Прогнозна стойност/).fill("1400000");
    await page.getByLabel(/^4\.3\.2 Стойност на концесията/).fill("1250000");
    await page.getByLabel(/^4\.4\.1 Конкретен срок/).fill("120");
    await answerNo(page, /^4\.4\.2/);
    await page.getByLabel(/4\.5\.1 Конкретен размер на роялти/).fill("5");
    await page
        .getByLabel(/^4\.5\.2 Минимално годишно концесионно възнаграждение/)
        .fill("48000");

    await goToNextFormStep(page);
    await page.getByLabel(/^4\.6 Общо договорени инвестиции/).fill("150000");
    await page.getByLabel(/4\.7\.1 Цена на чадър/).fill("10");
    await page.getByLabel(/4\.7\.2 Цена на шезлонг/).fill("12");
}

test.describe("concedent concession publication", () => {
    test.describe("success", () => {
        test("an officer creates a ЗУЧК concession and publishes it to the public register", async ({
            page,
            fixtureDatabase,
        }) => {
            test.setTimeout(180_000);
            const stepNavigation = page.getByRole("navigation", {
                name: "Стъпки на концесията",
            });

            // Arrange
            const concessionId =
                await test.step("create the concession", async () => {
                    await page.goto(
                        `/concedent/${concedentOfficer.organizationId}/concessions`,
                    );
                    await page
                        .getByRole("button", { name: "Създаване на концесия" })
                        .click();
                    const dialog = page.getByRole("dialog");
                    await dialog
                        .getByRole("combobox", {
                            name: "Закон, по който се предоставя концесията",
                        })
                        .click();
                    await page
                        .getByRole("option", {
                            name: "Закон за устройството на Черноморското крайбрежие",
                        })
                        .click();
                    await dialog
                        .getByLabel(/Наименование на концесията/)
                        .fill(concessionName);
                    await dialog
                        .getByRole("button", { name: "Създаване", exact: true })
                        .click();
                    await page.waitForURL(/\/concessions\/[0-9a-f-]{36}$/);

                    return page.url().split("/").at(-1) as string;
                });

            await test.step("fill the basic data", async () => {
                await fillBasicData(page);
                await expect(
                    stepNavigation.getByRole("link", {
                        name: "Попълнено Основни данни",
                    }),
                ).toBeVisible();
            });

            await test.step("keep the saved point after a reload", async () => {
                await page.reload();
                await expect(page.getByLabel(/Географска ширина/)).toHaveValue(
                    /43[.,]2048/,
                );
                await expect(page.getByLabel(/Географска дължина/)).toHaveValue(
                    /27[.,]9265/,
                );
            });

            await test.step("arrange the upload-only documents", async () => {
                await seedZuchkConcessionDocuments(
                    fixtureDatabase,
                    concessionId,
                );
            });

            await test.step("create and fill the award notice", async () => {
                await stepNavigation
                    .getByRole("link", { name: /Обявления/ })
                    .click();
                await page
                    .getByRole("button", { name: "Създаване на обявление" })
                    .click();
                await page.waitForURL(/\/publication-form\/[0-9a-f-]{36}\/1$/);
                await fillAwardNotice(page);
                await expect(
                    page.getByText("Черновата е запазена.").first(),
                ).toBeVisible();
            });

            // Act
            await test.step("validate and publish", async () => {
                await stepNavigation
                    .getByRole("link", {
                        name: "Валидиране и публикуване",
                        exact: true,
                    })
                    .click();
                await page.getByRole("button", { name: "Валидиране" }).click();
                await expect(
                    page.getByText("Обявлението премина валидирането."),
                ).toBeVisible();

                await page
                    .getByRole("button", { name: "Публикувай концесията" })
                    .click();
                await page
                    .getByRole("dialog", { name: "Публикуване на концесията" })
                    .getByRole("button", { name: "Публикувай концесията" })
                    .click();
                await expect(
                    page.getByText("Концесията е изпратена за публикуване."),
                ).toBeVisible();
            });

            // Assert
            await expect
                .poll(
                    async () => {
                        await page.reload();
                        return new URL(page.url()).pathname;
                    },
                    { timeout: 30_000 },
                )
                .toMatch(/\/management$/);
            const lotIdBadge = page.getByText(
                /^Партида 2157-\d+\/\d{2}\.\d{2}\.\d{4}$/,
            );
            await expect(lotIdBadge).toBeVisible();
            const lotId = (await lotIdBadge.textContent())?.replace(
                "Партида ",
                "",
            );

            await page.goto(`/concessions/${concessionId}`);
            await expect(
                page.getByText(lotId ?? "", { exact: true }),
            ).toBeVisible();
            await expect(
                page.getByRole("row", {
                    name: /^Обявление за възложена концесия /,
                }),
            ).toBeVisible();
        });
    });
});
