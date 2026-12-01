import { describe, expect, it } from "vitest";
import { renderPdfToBuffer } from "@/building-blocks/pdf";
import {
    ProcedureAmendmentComparisonPdf,
    type ProcedureAmendmentComparisonPdfChrome,
} from "../../documents/procedure-amendment-comparison.pdf";
import type { ProcedureAmendmentComparisonView } from "../../logic/procedure-amendment-comparison-view";

const paragraph =
    "Концесионерът се задължава да поддържа обекта на концесията в добро състояние съгласно чл. 71, ал. 1 от Закона за концесиите, както и да заплаща концесионно възнаграждение.";

const chrome: ProcedureAmendmentComparisonPdfChrome = {
    documentTitle: "Сравнение на поправката",
    generatedAtLabel: "Генерирано на",
    noChangesLabel: "Без промени",
    oldValueLabel: "Стара стойност",
    newValueLabel: "Нова стойност",
    basicDataSectionTitle: "Основни данни",
    publicationFormSectionTitle: "Обявление",
    documentsSectionTitle: "Документи",
    publicationFormNotStarted: "Обявлението не е започнато",
};

function buildValue(paragraphCount: number): string {
    return Array.from(
        { length: paragraphCount },
        (_unused, index) => `${index + 1}. ${paragraph}`,
    ).join(" ");
}

function buildView(
    paragraphsPerValue: number,
): ProcedureAmendmentComparisonView {
    return {
        header: {
            concessionName: "Концесия за морски плаж",
            publicationNumber: "00123-2026-0001",
            concedentName: "Министерство на туризма",
        },
        generatedAt: new Date("2026-08-25T09:00:00.000Z"),
        basicData: {
            hasChanges: true,
            fieldDiffs: [
                {
                    label: "Описание на обекта",
                    oldValue: buildValue(paragraphsPerValue),
                    newValue: buildValue(paragraphsPerValue),
                },
            ],
            listDiffs: [],
            awardCriteriaAdded: [],
            awardCriteriaRemoved: [],
            awardCriteriaWeightChanged: [],
            businessActivitiesAdded: [],
            businessActivitiesRemoved: [],
            businessActivitiesChanged: [],
        },
        publicationForm: { notStarted: true, hasChanges: false, entries: [] },
        documents: { hasChanges: false, typeGroups: [] },
    };
}

function countPages(pdf: Buffer): number {
    return (pdf.toString("latin1").match(/\/Type \/Page[^s]/g) ?? []).length;
}

describe("ProcedureAmendmentComparisonPdf", () => {
    describe("success", () => {
        it("keeps laying out a field row whose values are taller than one page", async () => {
            // Arrange
            const paragraphsPerValue = 100;
            const view = buildView(paragraphsPerValue);

            // Act
            const pdf = await renderPdfToBuffer(
                ProcedureAmendmentComparisonPdf({ view, chrome }),
            );

            // Assert
            expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
            expect(countPages(pdf)).toBeGreaterThan(4);
        }, 30_000);
    });
});
