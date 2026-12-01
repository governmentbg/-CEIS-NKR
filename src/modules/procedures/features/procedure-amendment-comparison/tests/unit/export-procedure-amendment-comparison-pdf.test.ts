import { Buffer } from "node:buffer";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectSuccessResult } from "@/tests/default-assertions";

const {
    getComparisonDataMock,
    buildComparisonMock,
    renderPdfToBufferMock,
    comparisonPdfMock,
} = vi.hoisted(() => ({
    getComparisonDataMock: vi.fn(),
    buildComparisonMock: vi.fn(),
    renderPdfToBufferMock: vi.fn(),
    comparisonPdfMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/application/localization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/application/localization")
        >()),
        getRequestLocale: vi.fn(async () => "bg"),
        getTranslator: vi.fn(async () => (keyword: string) => keyword),
    }),
);
vi.mock("@/building-blocks/pdf", () => ({
    renderPdfToBuffer: renderPdfToBufferMock,
}));
vi.mock("../../documents/procedure-amendment-comparison.pdf", () => ({
    ProcedureAmendmentComparisonPdf: comparisonPdfMock,
}));
vi.mock("../../logic/build-procedure-amendment-comparison", () => ({
    buildProcedureAmendmentComparison: buildComparisonMock,
}));
vi.mock(
    "../../application/get-procedure-amendment-comparison-data/get-procedure-amendment-comparison-data",
    () => ({ getProcedureAmendmentComparisonData: getComparisonDataMock }),
);

const { exportProcedureAmendmentComparisonPdf } = await import(
    "../../application/export-procedure-amendment-comparison-pdf/export-procedure-amendment-comparison-pdf"
);

const procedureId = createUuid();
const pdfBytes = Buffer.from("%PDF-1.4 comparison");

function viewFor(concessionName: string) {
    return { header: { concessionName } };
}

beforeEach(() => {
    vi.clearAllMocks();
    getComparisonDataMock.mockResolvedValue(success({ data: true }));
    buildComparisonMock.mockReturnValue(viewFor("Coastal parking"));
    renderPdfToBufferMock.mockResolvedValue(pdfBytes);
});

describe("exportProcedureAmendmentComparisonPdf", () => {
    describe("failure", () => {
        it("returns the comparison data failure without rendering a document", async () => {
            // Arrange
            const dataFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: "str_procedures_errors_not_found",
            });
            getComparisonDataMock.mockResolvedValue(dataFailure);

            // Act
            const result =
                await exportProcedureAmendmentComparisonPdf(procedureId);

            // Assert
            expect(result).toBe(dataFailure);
            expect(renderPdfToBufferMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("renders the comparison as a PDF named after the concession", async () => {
            // Act
            const result =
                await exportProcedureAmendmentComparisonPdf(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                fileName: "Coastal parking.pdf",
                contentBase64: pdfBytes.toString("base64"),
            });
            expect(getComparisonDataMock).toHaveBeenCalledWith(procedureId);
            expect(comparisonPdfMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    view: viewFor("Coastal parking"),
                }),
            );
        });

        it("replaces characters that are invalid in file names with spaces", async () => {
            // Arrange
            buildComparisonMock.mockReturnValue(
                viewFor('Parking: "north/south"?'),
            );

            // Act
            const result =
                await exportProcedureAmendmentComparisonPdf(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.fileName).toBe("Parking   north south.pdf");
        });

        it("names the file after the procedure when the concession name leaves nothing once sanitized", async () => {
            // Arrange
            buildComparisonMock.mockReturnValue(viewFor(' \\/:*?"<>| '));

            // Act
            const result =
                await exportProcedureAmendmentComparisonPdf(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.fileName).toBe("procedure.pdf");
        });
    });
});
