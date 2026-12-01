import { describe, expect, it } from "vitest";
import { renderPdfToBuffer } from "../../../pdf";
import { PublicationFormDocumentPdf } from "../../documents/publication-form-document.pdf";
import type { PublicationFormPrintModel } from "../../documents/publication-form-print-model";

const paragraph =
    "Концесионерът се задължава да поддържа обекта на концесията в добро състояние съгласно чл. 71, ал. 1 от Закона за концесиите (ДВ, бр. 96/2017 г.), както и да заплаща концесионно възнаграждение в размер на 12,5 % от приходите.";

function buildModel(
    rows: readonly { nodeId: string; label: string; value: string }[],
): PublicationFormPrintModel {
    return {
        title: "Обявление за откриване на процедура за определяне на концесионер",
        sections: [
            {
                pointNumber: "1",
                heading: "Раздел I: Концедент",
                rows,
                sections: [],
            },
        ],
    };
}

function buildRows(rowCount: number, paragraphsPerRow: number) {
    return Array.from({ length: rowCount }, (_, index) => ({
        nodeId: `field${index + 1}`,
        label: `Поле ${index + 1}`,
        value: Array.from(
            { length: paragraphsPerRow },
            (_unused, paragraphIndex) => `${paragraphIndex + 1}. ${paragraph}`,
        ).join(" "),
    }));
}

function countPages(pdf: Buffer): number {
    return (pdf.toString("latin1").match(/\/Type \/Page[^s]/g) ?? []).length;
}

describe("PublicationFormDocumentPdf", () => {
    describe("success", () => {
        it("renders a form whose rows paginate well past the page-number footer's first pass", async () => {
            // Arrange
            const model = buildModel(buildRows(30, 8));

            // Act
            const pdf = await renderPdfToBuffer(
                PublicationFormDocumentPdf({ model }),
            );

            // Assert
            expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
            expect(countPages(pdf)).toBeGreaterThan(10);
        }, 30_000);

        it("keeps laying out a single row whose value is taller than one page", async () => {
            // Arrange
            const paragraphsPerRow = 150;
            const model = buildModel(buildRows(1, paragraphsPerRow));

            // Act
            const pdf = await renderPdfToBuffer(
                PublicationFormDocumentPdf({ model }),
            );

            // Assert
            expect(countPages(pdf)).toBeGreaterThan(4);
        }, 30_000);
    });
});
