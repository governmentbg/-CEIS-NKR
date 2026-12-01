import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    buildConcessionAmendmentComparisonMock,
    chromeComponentMock,
    getConcessionAmendmentComparisonDataMock,
    getRequestLocaleMock,
    getTranslatorMock,
    renderPdfToBufferMock,
} = vi.hoisted(() => ({
    buildConcessionAmendmentComparisonMock: vi.fn(),
    chromeComponentMock: vi.fn(),
    getConcessionAmendmentComparisonDataMock: vi.fn(),
    getRequestLocaleMock: vi.fn(),
    getTranslatorMock: vi.fn(),
    renderPdfToBufferMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/application/localization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/application/localization")
        >()),
        getRequestLocale: getRequestLocaleMock,
        getTranslator: getTranslatorMock,
    }),
);

vi.mock("@/building-blocks/pdf", () => ({
    renderPdfToBuffer: renderPdfToBufferMock,
}));

vi.mock("../../documents/concession-amendment-comparison.pdf", () => ({
    ConcessionAmendmentComparisonPdf: chromeComponentMock,
}));

vi.mock("../../logic/build-concession-amendment-comparison", () => ({
    buildConcessionAmendmentComparison: buildConcessionAmendmentComparisonMock,
}));

vi.mock(
    "../../application/get-concession-amendment-comparison-data/get-concession-amendment-comparison-data",
    () => ({
        getConcessionAmendmentComparisonData:
            getConcessionAmendmentComparisonDataMock,
    }),
);

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectSuccessResult } from "@/tests/default-assertions";
import { exportConcessionAmendmentComparisonPdf } from "../../application/export-concession-amendment-comparison-pdf/export-concession-amendment-comparison-pdf";

const concessionId = "01970000-0000-7000-8000-000000000061";
const locale = "bg";
const comparisonData = { header: { concessionName: "Harbour concession" } };
const comparisonView = {
    header: { concessionName: "Harbour concession" },
    sections: [],
};
const pdfElement = { type: "pdf-document" };
const pdfBytes = Buffer.from("%PDF-1.7 comparison");
const now = new Date("2026-05-10T09:30:00.000Z");

function translate(keyword: string): string {
    return `translated:${keyword}`;
}

function givenComparisonViewNamed(concessionName: string): void {
    buildConcessionAmendmentComparisonMock.mockReturnValue({
        ...comparisonView,
        header: { concessionName },
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(now);
    getConcessionAmendmentComparisonDataMock.mockResolvedValue({
        isSuccess: true,
        value: comparisonData,
    });
    getRequestLocaleMock.mockResolvedValue(locale);
    getTranslatorMock.mockResolvedValue(translate);
    buildConcessionAmendmentComparisonMock.mockReturnValue(comparisonView);
    chromeComponentMock.mockReturnValue(pdfElement);
    renderPdfToBufferMock.mockResolvedValue(pdfBytes);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("exportConcessionAmendmentComparisonPdf", () => {
    describe("success", () => {
        it("renders the comparison of the concession and returns it base64 encoded", async () => {
            // Arrange
            givenComparisonViewNamed("Harbour concession");

            // Act
            const result =
                await exportConcessionAmendmentComparisonPdf(concessionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                fileName: "Harbour concession.pdf",
                contentBase64: pdfBytes.toString("base64"),
            });
            expect(
                getConcessionAmendmentComparisonDataMock,
            ).toHaveBeenCalledWith(concessionId);
            expect(buildConcessionAmendmentComparisonMock).toHaveBeenCalledWith(
                comparisonData,
                locale,
                translate,
                now,
            );
            expect(renderPdfToBufferMock).toHaveBeenCalledWith(pdfElement);
        });

        it("passes the view and translated chrome labels to the pdf document", async () => {
            // Arrange
            givenComparisonViewNamed("Harbour concession");

            // Act
            await exportConcessionAmendmentComparisonPdf(concessionId);

            // Assert
            expect(chromeComponentMock).toHaveBeenCalledWith({
                view: expect.objectContaining({
                    header: { concessionName: "Harbour concession" },
                }),
                chrome: {
                    documentTitle: translate(
                        str.concessions.amendmentComparison.dialogTitle,
                    ),
                    generatedAtLabel: translate(
                        str.concessions.amendmentComparison.pdf
                            .generatedAtLabel,
                    ),
                    noChangesLabel: translate(
                        str.concessions.amendmentComparison.noChanges,
                    ),
                    oldValueLabel: translate(
                        str.concessions.amendmentComparison.oldValueLabel,
                    ),
                    newValueLabel: translate(
                        str.concessions.amendmentComparison.newValueLabel,
                    ),
                    basicDataSectionTitle: translate(
                        str.concessions.amendmentComparison.basicData
                            .sectionTitle,
                    ),
                    documentsSectionTitle: translate(
                        str.concessions.amendmentComparison.documents
                            .sectionTitle,
                    ),
                    documentAddedLabel: translate(
                        str.concessions.amendmentComparison.documents
                            .addedLabel,
                    ),
                    documentRemovedLabel: translate(
                        str.concessions.amendmentComparison.documents
                            .removedLabel,
                    ),
                },
            });
        });

        it("replaces characters that are invalid in file names with spaces", async () => {
            // Arrange
            givenComparisonViewNamed('Road: "North"/South?');

            // Act
            const result =
                await exportConcessionAmendmentComparisonPdf(concessionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.fileName).toBe("Road   North  South.pdf");
        });

        it("names the file after a generic label when the concession name is blank after sanitising", async () => {
            // Arrange
            givenComparisonViewNamed(" */? ");

            // Act
            const result =
                await exportConcessionAmendmentComparisonPdf(concessionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.fileName).toBe("concession.pdf");
        });
    });

    describe("failure", () => {
        it("returns the data failure without rendering a pdf", async () => {
            // Arrange
            const dataFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notAnAmendment,
            });
            getConcessionAmendmentComparisonDataMock.mockResolvedValue(
                dataFailure,
            );

            // Act
            const result =
                await exportConcessionAmendmentComparisonPdf(concessionId);

            // Assert
            expect(result).toBe(dataFailure);
            expect(renderPdfToBufferMock).not.toHaveBeenCalled();
        });
    });
});
