import { isValidElement, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { renderPdfToBuffer } from "@/building-blocks/pdf";
import {
    ConcessionAmendmentComparisonPdf,
    type ConcessionAmendmentComparisonPdfChrome,
} from "../../documents/concession-amendment-comparison.pdf";
import type { ConcessionAmendmentComparisonView } from "../../logic/concession-amendment-comparison-view";

const paragraph =
    "Концесионерът се задължава да поддържа обекта на концесията в добро състояние съгласно чл. 71, ал. 1 от Закона за концесиите, както и да заплаща концесионно възнаграждение.";

const chrome: ConcessionAmendmentComparisonPdfChrome = {
    documentTitle: "Промени спрямо публикуваната концесия",
    generatedAtLabel: "Генерирано на",
    noChangesLabel: "Няма промени",
    oldValueLabel: "Преди",
    newValueLabel: "След",
    basicDataSectionTitle: "Основни данни",
    documentsSectionTitle: "Документи",
    documentAddedLabel: "Добавен",
    documentRemovedLabel: "Премахнат",
};

function buildValue(paragraphCount: number): string {
    return Array.from(
        { length: paragraphCount },
        (_unused, index) => `${index + 1}. ${paragraph}`,
    ).join(" ");
}

function buildView(
    paragraphsPerValue: number,
): ConcessionAmendmentComparisonView {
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
        },
        documents: { hasChanges: false, typeGroups: [] },
    };
}

function countPages(pdf: Buffer): number {
    return (pdf.toString("latin1").match(/\/Type \/Page[^s]/g) ?? []).length;
}

function textLeaves(node: ReactNode): string[] {
    if (typeof node === "string") {
        return [node];
    }

    if (Array.isArray(node)) {
        return node.flatMap(textLeaves);
    }

    if (isValidElement<{ children?: ReactNode }>(node)) {
        if (typeof node.type === "function") {
            const render = node.type as (props: unknown) => ReactNode;

            return textLeaves(render(node.props));
        }

        return textLeaves(node.props.children);
    }

    return [];
}

describe("ConcessionAmendmentComparisonPdf", () => {
    describe("success", () => {
        it("keeps laying out a field row whose values are taller than one page", async () => {
            // Arrange
            const paragraphsPerValue = 100;
            const view = buildView(paragraphsPerValue);

            // Act
            const pdf = await renderPdfToBuffer(
                ConcessionAmendmentComparisonPdf({ view, chrome }),
            );

            // Assert
            expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
            expect(countPages(pdf)).toBeGreaterThan(4);
        }, 30_000);

        it("labels an added document and a removed one with their own states", () => {
            // Arrange
            const addedName = "Нов договор.pdf";
            const removedName = "Старо приложение.pdf";
            const view: ConcessionAmendmentComparisonView = {
                ...buildView(1),
                basicData: { hasChanges: false, fieldDiffs: [], listDiffs: [] },
                documents: {
                    hasChanges: true,
                    typeGroups: [
                        {
                            typeLabel: "Договор",
                            changes: [
                                {
                                    kind: "added",
                                    name: addedName,
                                    description: "",
                                },
                                {
                                    kind: "removed",
                                    name: removedName,
                                    description: "",
                                },
                            ],
                        },
                    ],
                },
            };

            // Act
            const text = textLeaves(
                ConcessionAmendmentComparisonPdf({ view, chrome }),
            ).join(" ");

            // Assert
            expect(text).toContain(chrome.documentAddedLabel);
            expect(text).toContain(chrome.documentRemovedLabel);
            expect(text).toContain(addedName);
            expect(text).toContain(removedName);
        });
    });
});
