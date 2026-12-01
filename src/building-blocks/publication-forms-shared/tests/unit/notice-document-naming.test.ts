import { describe, expect, it } from "vitest";

import { str, type TranslationValues } from "../../../application/localization";
import {
    toNoticeDocumentFileName,
    toNoticeDocumentNames,
} from "../../application/export/notice-document-naming";

const fallbackFileName = "Обявление.pdf";

function fakeTranslate(key: string, values?: TranslationValues): string {
    return [key, ...Object.values(values ?? {})].join(" ");
}

describe("toNoticeDocumentFileName", () => {
    describe("success", () => {
        it("appends the pdf extension to a plain title", () => {
            // Arrange
            const title = "Обявление за концесия";

            // Act
            const fileName = toNoticeDocumentFileName(title);

            // Assert
            expect(fileName).toBe(`${title}.pdf`);
        });

        it("replaces path separators, reserved characters and control characters with spaces", () => {
            // Arrange
            const title = 'Concession/Lot:1*?"<>|\r\nNotice';

            // Act
            const fileName = toNoticeDocumentFileName(title);

            // Assert
            expect(fileName).toBe("Concession Lot 1 Notice.pdf");
        });

        it("uses the Bulgarian fallback name when the title is left empty by sanitising", () => {
            // Arrange
            const title = "/:*?";

            // Act
            const fileName = toNoticeDocumentFileName(title);

            // Assert
            expect(fileName).toBe(fallbackFileName);
        });
    });
});

describe("toNoticeDocumentNames", () => {
    describe("success", () => {
        it("names the file after the title when no file name is given", () => {
            // Arrange
            const naming = {
                titleKeyword: str.concessions.executionInfo.formTitle,
                titleValues: { year: "2025" },
            };

            // Act
            const names = toNoticeDocumentNames(fakeTranslate, naming);

            // Assert
            expect(names).toEqual({
                title: `${str.concessions.executionInfo.formTitle} 2025`,
                fileName: `${str.concessions.executionInfo.formTitle} 2025.pdf`,
            });
        });

        it("names the file apart from the title when a file name is given", () => {
            // Arrange
            const naming = {
                titleKeyword: str.concessions.executionInfo.documentTitle,
                titleValues: { year: "2025", concessionName: "Плаж Централен" },
                fileNameKeyword: str.concessions.executionInfo.formTitle,
                fileNameValues: { year: "2025" },
            };

            // Act
            const names = toNoticeDocumentNames(fakeTranslate, naming);

            // Assert
            expect(names).toEqual({
                title: `${str.concessions.executionInfo.documentTitle} 2025 Плаж Централен`,
                fileName: `${str.concessions.executionInfo.formTitle} 2025.pdf`,
            });
        });
    });
});
