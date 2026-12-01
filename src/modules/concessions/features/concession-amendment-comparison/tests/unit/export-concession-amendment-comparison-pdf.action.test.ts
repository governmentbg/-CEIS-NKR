import { beforeEach, describe, expect, it, vi } from "vitest";

const { canManageConcessionMock, exportConcessionAmendmentComparisonPdfMock } =
    vi.hoisted(() => ({
        canManageConcessionMock: vi.fn(),
        exportConcessionAmendmentComparisonPdfMock: vi.fn(),
    }));

vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: {
        canManageConcession: canManageConcessionMock,
    },
}));

vi.mock(
    "../../application/export-concession-amendment-comparison-pdf/export-concession-amendment-comparison-pdf",
    () => ({
        exportConcessionAmendmentComparisonPdf:
            exportConcessionAmendmentComparisonPdfMock,
    }),
);

import { success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { exportConcessionAmendmentComparisonPdfAction } from "../../application/export-concession-amendment-comparison-pdf/export-concession-amendment-comparison-pdf.action";

const concessionId = "01970000-0000-7000-8000-000000000071";
const exportedPdf = {
    fileName: "Harbour concession.pdf",
    contentBase64: "JVBERi0=",
};

beforeEach(() => {
    vi.clearAllMocks();
    canManageConcessionMock.mockResolvedValue(undefined);
    exportConcessionAmendmentComparisonPdfMock.mockResolvedValue(
        success(exportedPdf),
    );
});

describe("exportConcessionAmendmentComparisonPdfAction", () => {
    describe("success", () => {
        it("exports the comparison of a concession the caller can manage", async () => {
            // Arrange
            const input = { concessionId };

            // Act
            const result =
                await exportConcessionAmendmentComparisonPdfAction(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(exportedPdf);
            expect(canManageConcessionMock).toHaveBeenCalledWith(concessionId);
            expect(
                exportConcessionAmendmentComparisonPdfMock,
            ).toHaveBeenCalledWith(concessionId);
        });
    });

    describe("failure", () => {
        it("rejects an input that is not a concession id without authorizing or exporting", async () => {
            // Arrange
            const input = { concessionId: "not-a-concession-id" };

            // Act
            const result =
                await exportConcessionAmendmentComparisonPdfAction(input);

            // Assert
            expectFailureResult(result);
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(
                exportConcessionAmendmentComparisonPdfMock,
            ).not.toHaveBeenCalled();
        });

        it("propagates the authorization failure without exporting", async () => {
            // Arrange
            const forbidden = new Error("forbidden");
            canManageConcessionMock.mockRejectedValue(forbidden);

            // Act
            const exporting = exportConcessionAmendmentComparisonPdfAction({
                concessionId,
            });

            // Assert
            await expect(exporting).rejects.toBe(forbidden);
            expect(
                exportConcessionAmendmentComparisonPdfMock,
            ).not.toHaveBeenCalled();
        });

        it("returns the export failure unchanged", async () => {
            // Arrange
            const exportFailure = {
                isSuccess: false,
                error: { kind: "state" },
            };
            exportConcessionAmendmentComparisonPdfMock.mockResolvedValue(
                exportFailure,
            );

            // Act
            const result = await exportConcessionAmendmentComparisonPdfAction({
                concessionId,
            });

            // Assert
            expect(result).toBe(exportFailure);
        });
    });
});
