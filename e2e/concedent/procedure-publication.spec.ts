import type { Page } from "@playwright/test";

import { concedentOfficer } from "../data/concedent-officer";
import { seedProcedurePublicationGates } from "../data/seed-publication-gates";
import { expect, test } from "../utils/fixtures";
import {
    answerNo,
    formatRegistryDate,
    pickCalendarDate,
    pickComboboxOption,
    pickNomenclatureCode,
} from "../utils/form-controls";

const concessionName = "E2E процедура за поддръжка на градски паркове";
const parksMaintenanceCpv = "77310000";
const stateGazetteIssueNumber = "62";

// Far enough ahead for the 25 days the notice requires between it and the
// State Gazette submission date, wherever in the month the suite runs.
function submissionDeadline(): Date {
    const deadline = new Date();
    deadline.setDate(1);
    deadline.setMonth(deadline.getMonth() + 2);
    deadline.setDate(15);
    return deadline;
}

async function fillBasicData(page: Page) {
    await page.getByRole("radio", { name: "Концесия за услуги" }).check();
    await page
        .getByRole("checkbox", {
            name: "Извършване на една или повече стопански дейности с обекта на концесията",
        })
        .check();
    await page
        .getByLabel(/^Кратко описание на предмета на концесията задължително/)
        .fill(
            "Поддръжка и стопанисване на градските паркове и зелените площи в община Варна.",
        );
    await answerNo(page, /секторни дейности/);
    await answerNo(page, /Концесията е запазена/);
    await pickNomenclatureCode(
        page,
        page.getByRole("button", { name: /Основен CPV код/ }),
        parksMaintenanceCpv,
    );
    await pickComboboxOption(
        page,
        page.getByRole("combobox", { name: /Община/ }),
        "Варна",
        "Варна",
    );
    await pickComboboxOption(
        page,
        page.getByRole("combobox", { name: /Населено място/ }),
        "Варна",
        /^гр\.\s+Варна$/,
    );
    await pickNomenclatureCode(
        page,
        page.getByRole("button", { name: /NUTS код/ }),
        "BG331",
    );
    await page
        .getByLabel(/Кратко описание на обекта/)
        .fill("Градски паркове с обща площ около 40 хектара.");
    await page.getByLabel(/Географска ширина/).fill("43.2141");
    await page.getByLabel(/Географска дължина/).fill("27.9147");
    await page.getByLabel(/Прогнозна стойност/).fill("900000");
    await page.getByLabel(/Максимален срок/).fill("120");
    await page.getByRole("combobox", { name: /Вид процедура/ }).click();
    await page.getByRole("option", { name: "Открита процедура" }).click();
    await page
        .getByRole("group", { name: /срок на концесията може да се промени/ })
        .getByRole("radio", { name: /^Не/ })
        .check();
    await pickCalendarDate(
        page,
        page.getByRole("button", { name: /Дата задължително/ }),
        submissionDeadline(),
    );
    await page.getByLabel(/Час задължително/).fill("17:00");
    await page.getByRole("button", { name: "Добави критерий" }).click();
    await page
        .getByLabel(/Критерий задължително/)
        .fill("Размер на концесионното възнаграждение");
    await page.getByLabel(/Тежест/).fill("100");
    await answerNo(page, /финансирана със средства на Европейския съюз/);
}

async function goToNextFormStep(page: Page) {
    const currentUrl = page.url();
    await page.getByRole("button", { name: "Напред" }).click();
    await page.waitForURL((url) => url.toString() !== currentUrl);
}

// Answers only what the concedent profile and basic data cannot, choosing
// "no" wherever it keeps further fields from appearing.
async function fillConcessionNotice(page: Page) {
    await page
        .getByRole("radio", {
            name: "Адресът на службата съвпада с този по т. 1.2",
        })
        .check();
    await page.getByRole("checkbox", { name: "Пощенска услуга" }).check();
    await page
        .getByRole("checkbox", {
            name: "адреса, посочен в т. 1.2",
            exact: true,
        })
        .check();

    await goToNextFormStep(page);
    await goToNextFormStep(page);
    await answerNo(page, /С клауза за преразглеждане/);

    await goToNextFormStep(page);
    await page
        .getByRole("group", {
            name: /нарушаване на икономическия баланс/,
        })
        .getByRole("radio", {
            name: "Не се предвиждат обстоятелства, различни от изброените в чл. 123, ал. 2 от Закона за концесиите",
        })
        .check();
    await page
        .getByLabel(/Приложими задължения в областта на екологичното/)
        .fill(
            "Концесионерът спазва приложимото екологично, социално и трудово законодателство.",
        );
    await page
        .getByRole("group", {
            name: /Задължения, свързани с националната сигурност/,
        })
        .getByRole("radio", { name: "Не се предвиждат" })
        .check();
    await answerNo(page, /Задължения за застраховане/);
    await page
        .getByLabel(/^2\.6\.5\.1 Услуга/)
        .fill("Поддръжка на зелени площи");
    await pickNomenclatureCode(
        page,
        page.getByRole("button", { name: /CPV код задължително/ }),
        parksMaintenanceCpv,
    );
    await page.getByLabel(/Прогнозна цена \(EUR без ДДС\)/).fill("50000");
    await page
        .getByLabel(/Основни права и задължения по концесионния договор/)
        .fill(
            "Концесионерът стопанисва и поддържа парковете, а концедентът упражнява контрол.",
        );
    await page
        .getByRole("group", {
            name: /възлагането от концесионера на договори за подизпълнение/,
        })
        .getByRole("radio", { name: "Не се предвиждат" })
        .check();
    await page
        .getByRole("group", {
            name: /Обектът на концесията може да се отдава под наем/,
        })
        .getByRole("radio", { name: "Не се предвиждат" })
        .check();

    await goToNextFormStep(page);
    for (const question of [/Гаранции за изпълнение/, /Други обезпечения/]) {
        await page
            .getByRole("group", { name: question })
            .getByRole("radio", { name: "Не се предвиждат" })
            .check();
    }
    for (const question of [
        /Еднократно концесионно възнаграждение/,
        /Годишно \(минимално\) концесионно възнаграждение/,
        /Максимален гратисен период/,
        /плащания от концедента към концесионера/,
        /безвъзмездна финансова помощ от Европейските/,
        /делегирана от държавата дейност/,
    ]) {
        await answerNo(page, question);
    }

    await goToNextFormStep(page);
    await goToNextFormStep(page);
    await page
        .getByRole("checkbox", {
            name: /безплатен достъп на интернет адрес: http/,
        })
        .check();
    await page
        .getByRole("checkbox", {
            name: "На адреса, посочен в т. 1.2 от Раздел I",
            exact: true,
        })
        .check();

    await goToNextFormStep(page);
    await answerNo(page, /Офертите може да се представят във варианти/);

    await goToNextFormStep(page);
    await answerNo(page, /Публично-частно дружество/);
    await page
        .getByRole("group", { name: /Проектно дружество/ })
        .getByRole("radio", {
            name: "Да, ако това е предложено с офертата в съответствие с чл. 21, ал. 3 от Закона за концесиите",
        })
        .check();
    await page
        .getByRole("group", {
            name: /сроковете за подаване на жалби/,
        })
        .getByRole("radio", { name: "На адреса, посочен в т. 1.2 от Раздел I" })
        .check();

    await goToNextFormStep(page);
    await pickCalendarDate(
        page,
        page.getByRole("button", {
            name: /Дата на изпращане на обявлението за публикуване в Държавен вестник/,
        }),
        new Date(),
    );
}

test.describe("concedent procedure publication", () => {
    test.describe("success", () => {
        test("an officer creates a below-threshold procedure and publishes it until it opens for submissions", async ({
            page,
            fixtureDatabase,
        }) => {
            test.setTimeout(180_000);
            const stepNavigation = page.getByRole("navigation", {
                name: "Стъпки на процедурата",
            });

            // Arrange
            const procedureId =
                await test.step("create the procedure", async () => {
                    await page.goto(
                        `/concedent/${concedentOfficer.organizationId}/procedures`,
                    );
                    await page
                        .getByRole("button", { name: "Създаване на процедура" })
                        .click();
                    const dialog = page.getByRole("dialog");
                    await dialog
                        .getByLabel(/Наименование на концесията/)
                        .fill(concessionName);
                    await dialog
                        .getByRole("button", { name: "Създаване", exact: true })
                        .click();
                    await page.waitForURL(/\/procedures\/[0-9a-f-]{36}$/);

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

            await test.step("arrange the upload-only publish gates", async () => {
                await seedProcedurePublicationGates(
                    fixtureDatabase,
                    procedureId,
                );
            });

            await test.step("create and fill the concession notice", async () => {
                await stepNavigation
                    .getByRole("link", { name: /Обявления/ })
                    .click();
                await page
                    .getByRole("button", { name: "Създаване на обявление" })
                    .click();
                await page.waitForURL(/\/publication-form\/[0-9a-f-]{36}\/1$/);
                await fillConcessionNotice(page);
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
                    .getByRole("button", { name: "Публикувай процедурата" })
                    .click();
                await page
                    .getByRole("dialog", { name: "Публикуване на процедурата" })
                    .getByRole("button", { name: "Публикувай процедурата" })
                    .click();
                await expect(
                    page.getByText("Процедурата е изпратена за публикуване."),
                ).toBeVisible();
            });

            await test.step("confirm the State Gazette issue", async () => {
                const confirmButton = page.getByRole("button", {
                    name: "Потвърди и публикувай",
                });
                // The panel re-reads itself until the background worker has
                // handed the notice to the provider.
                await expect(confirmButton).toBeEnabled({ timeout: 45_000 });

                await page
                    .getByLabel("Номер на броя на Държавен вестник")
                    .fill(stateGazetteIssueNumber);
                await pickCalendarDate(
                    page,
                    page.getByRole("button", {
                        name: /Дата на броя на Държавен вестник/,
                    }),
                    new Date(),
                );
                await confirmButton.click();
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
                /^Партида 1127-\d+\/\d{2}\.\d{2}\.\d{4}$/,
            );
            await expect(lotIdBadge).toBeVisible();
            const lotId = (await lotIdBadge.textContent())?.replace(
                "Партида ",
                "",
            );

            await page.goto(`/procedures/${procedureId}`);
            await expect(
                page.getByText(lotId ?? "", { exact: true }),
            ).toBeVisible();
            const issueDate = formatRegistryDate(new Date()).replaceAll(
                ".",
                "\\.",
            );
            await expect(
                page.getByRole("row", {
                    name: new RegExp(
                        `Обявление за откриване на процедура .* бр\\. ${stateGazetteIssueNumber} от ${issueDate}`,
                    ),
                }),
            ).toBeVisible();
        });
    });
});
