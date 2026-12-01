import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: (work: () => Promise<unknown>) => work(),
    }),
);
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        enqueuePublicationFormDocument: vi.fn(),
        publicationFormReadOnlyRepository: {
            findPublishedIdsMissingExportedDocument: vi.fn(),
        },
    }),
);
vi.mock(
    "../../infrastructure/concession-execution-info-read-only-repository",
    () => ({
        concessionExecutionInfoReadOnlyRepository: {
            findManyByPublicationFormIds: vi.fn(),
        },
    }),
);

import {
    enqueuePublicationFormDocument,
    publicationFormReadOnlyRepository,
} from "@/building-blocks/publication-forms-shared";
import { concessionExecutionInfoDocumentTitle } from "../../application/concession-execution-info-document-title";
import { scheduleMissingConcessionExecutionInfoDocuments } from "../../application/schedule-missing-concession-execution-info-documents/schedule-missing-concession-execution-info-documents";
import { concessionExecutionInfoReadOnlyRepository } from "../../infrastructure/concession-execution-info-read-only-repository";

const findMissingIds = vi.mocked(
    publicationFormReadOnlyRepository.findPublishedIdsMissingExportedDocument,
);
const findManyReports = vi.mocked(
    concessionExecutionInfoReadOnlyRepository.findManyByPublicationFormIds,
);
const enqueueDocumentMock = vi.mocked(enqueuePublicationFormDocument);

const candidatePageSize = 100;
const maxDocumentsPerSweep = 100;
const reportingYear = 2025;
const concessionName = "Концесия за морски плаж Централен";

function formIdsOf(count: number, prefix: string): string[] {
    return Array.from(
        { length: count },
        (_, index) =>
            `019ee082-1de6-7000-a92b-${prefix}${String(index).padStart(5, "0")}`,
    );
}

function reportsFor(publicationFormIds: readonly string[]) {
    return publicationFormIds.map((publicationFormId) => ({
        publicationFormId,
        reportingYear,
        concessionName,
    }));
}

beforeEach(() => {
    vi.clearAllMocks();
    findMissingIds.mockResolvedValue([]);
    findManyReports.mockResolvedValue([]);
});

describe("scheduleMissingConcessionExecutionInfoDocuments", () => {
    describe("success", () => {
        it("schedules a titled document for each report missing one and stops at a short page", async () => {
            // Arrange
            const publicationFormIds = [
                "019ee082-1de6-7000-a92b-000000000001",
                "019ee082-1de6-7000-a92b-000000000002",
            ];
            findMissingIds.mockResolvedValueOnce(publicationFormIds);
            findManyReports.mockResolvedValue(reportsFor(publicationFormIds));

            // Act
            const summary =
                await scheduleMissingConcessionExecutionInfoDocuments();

            // Assert
            expect(findMissingIds).toHaveBeenCalledTimes(1);
            expect(findManyReports).toHaveBeenCalledWith(publicationFormIds);
            expect(enqueueDocumentMock).toHaveBeenCalledTimes(2);
            expect(enqueueDocumentMock).toHaveBeenCalledWith({
                publicationFormId: publicationFormIds[0],
                ...concessionExecutionInfoDocumentTitle({
                    reportingYear,
                    concessionName,
                }),
            });
            expect(summary).toEqual({ examinedCandidates: 2, scheduled: 2 });
        });

        it("keeps paging past a full page that schedules nothing and then stops on an empty page", async () => {
            // Arrange
            const firstPage = formIdsOf(candidatePageSize, "a");
            findMissingIds
                .mockResolvedValueOnce(firstPage)
                .mockResolvedValueOnce([]);
            findManyReports.mockResolvedValue([]);

            // Act
            const summary =
                await scheduleMissingConcessionExecutionInfoDocuments();

            // Assert
            expect(findMissingIds).toHaveBeenNthCalledWith(
                2,
                expect.any(Array),
                candidatePageSize,
                firstPage[candidatePageSize - 1],
            );
            expect(enqueueDocumentMock).not.toHaveBeenCalled();
            expect(summary).toEqual({
                examinedCandidates: candidatePageSize,
                scheduled: 0,
            });
        });

        it("stops scheduling once the sweep reaches its document limit", async () => {
            // Arrange
            const firstPage = formIdsOf(candidatePageSize, "b");
            const secondPage = formIdsOf(candidatePageSize, "c");
            findMissingIds
                .mockResolvedValueOnce(firstPage)
                .mockResolvedValueOnce(secondPage);
            findManyReports
                .mockResolvedValueOnce(reportsFor(firstPage.slice(0, 60)))
                .mockResolvedValueOnce(reportsFor(secondPage));

            // Act
            const summary =
                await scheduleMissingConcessionExecutionInfoDocuments();

            // Assert
            expect(enqueueDocumentMock).toHaveBeenCalledTimes(
                maxDocumentsPerSweep,
            );
            expect(findMissingIds).toHaveBeenCalledTimes(2);
            expect(summary).toEqual({
                examinedCandidates: 2 * candidatePageSize,
                scheduled: maxDocumentsPerSweep,
            });
        });

        it("returns an empty summary when no published report is missing its document", async () => {
            // Arrange
            findMissingIds.mockResolvedValue([]);

            // Act
            const summary =
                await scheduleMissingConcessionExecutionInfoDocuments();

            // Assert
            expect(findManyReports).not.toHaveBeenCalled();
            expect(enqueueDocumentMock).not.toHaveBeenCalled();
            expect(summary).toEqual({ examinedCandidates: 0, scheduled: 0 });
        });
    });
});
