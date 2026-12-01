import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    canManageConcessionMock,
    loadPublicationForActionMock,
    exportConcessionPublicationPdfMock,
} = vi.hoisted(() => ({
    canManageConcessionMock: vi.fn(),
    loadPublicationForActionMock: vi.fn(),
    exportConcessionPublicationPdfMock: vi.fn(),
}));

vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: {
        canManageConcession: canManageConcessionMock,
    },
}));

vi.mock("../../application/load-publication-for-action", () => ({
    loadPublicationForAction: loadPublicationForActionMock,
}));

vi.mock(
    "../../application/export-concession-publication-pdf/export-concession-publication-pdf",
    () => ({
        exportConcessionPublicationPdf: exportConcessionPublicationPdfMock,
    }),
);

const { exportConcessionPublicationPdfAction } = await import(
    "../../application/export-concession-publication-pdf/export-concession-publication-pdf.action"
);

const concessionPublicationId = createUuid();
const publicationFormId = createUuid();
const concession = { id: createUuid() };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("exportConcessionPublicationPdfAction", () => {
    describe("success", () => {
        it("exports the PDF of the publication after authorizing the concession", async () => {
            // Arrange
            const target = { concession, publicationFormId };
            loadPublicationForActionMock.mockResolvedValue(target);
            canManageConcessionMock.mockResolvedValue(undefined);
            const exported = success({ fileName: "notice.pdf" });
            exportConcessionPublicationPdfMock.mockResolvedValue(exported);

            // Act
            const result = await exportConcessionPublicationPdfAction({
                concessionPublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(loadPublicationForActionMock).toHaveBeenCalledWith(
                concessionPublicationId,
            );
            expect(canManageConcessionMock).toHaveBeenCalledWith(concession);
            expect(exportConcessionPublicationPdfMock).toHaveBeenCalledWith(
                target,
            );
            expect(result).toBe(exported);
        });
    });

    describe("failure", () => {
        it("rejects a malformed publication id before loading the publication", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await exportConcessionPublicationPdfAction({
                concessionPublicationId: malformedId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(loadPublicationForActionMock).not.toHaveBeenCalled();
            expect(exportConcessionPublicationPdfMock).not.toHaveBeenCalled();
        });

        it("reports not found when the publication does not exist", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result = await exportConcessionPublicationPdfAction({
                concessionPublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(exportConcessionPublicationPdfMock).not.toHaveBeenCalled();
        });
    });
});
