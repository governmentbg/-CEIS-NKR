import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";

const {
    findMissingDocumentIdsMock,
    findManyByPublicationFormIdsMock,
    enqueuePublicationFormDocumentMock,
} = vi.hoisted(() => ({
    findMissingDocumentIdsMock: vi.fn(),
    findManyByPublicationFormIdsMock: vi.fn(),
    enqueuePublicationFormDocumentMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: (operation: () => unknown) => operation(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    enqueuePublicationFormDocument: enqueuePublicationFormDocumentMock,
    publicationFormReadOnlyRepository: {
        findPublishedIdsMissingExportedDocument: findMissingDocumentIdsMock,
    },
}));

vi.mock(
    "../../infrastructure/concession-publication-read-only-repository",
    () => ({
        concessionPublicationReadOnlyRepository: {
            findManyByPublicationFormIds: findManyByPublicationFormIdsMock,
        },
    }),
);

const { scheduleMissingConcessionNoticeDocuments } = await import(
    "../../application/schedule-missing-concession-notice-documents/schedule-missing-concession-notice-documents"
);

const pageSize = 100;

function publicationRows(count: number) {
    return Array.from({ length: count }, () => ({
        publicationFormId: createUuid(),
        formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
        kind: ConcessionPublicationKind.AwardNotice,
    }));
}

beforeEach(() => {
    vi.clearAllMocks();
    findMissingDocumentIdsMock.mockReset();
    enqueuePublicationFormDocumentMock.mockResolvedValue(undefined);
});

describe("scheduleMissingConcessionNoticeDocuments", () => {
    describe("success", () => {
        it("schedules a document for each published notice that has none, and reports the candidates it examined", async () => {
            // Arrange
            const rows = publicationRows(2);
            findMissingDocumentIdsMock.mockResolvedValueOnce(
                rows.map((row) => row.publicationFormId),
            );

            findManyByPublicationFormIdsMock.mockResolvedValue(rows);

            // Act
            const summary = await scheduleMissingConcessionNoticeDocuments();

            // Assert
            expect(summary).toEqual({ examinedCandidates: 2, scheduled: 2 });
            expect(findMissingDocumentIdsMock).toHaveBeenNthCalledWith(
                1,
                Object.values(ConcessionPublicationFormKey),
                pageSize,
                undefined,
            );
            expect(enqueuePublicationFormDocumentMock).toHaveBeenCalledWith({
                publicationFormId: rows[0]?.publicationFormId,
                titleKeyword:
                    str.concessions.publication.formNames.bgAwardNotice,
            });
            expect(enqueuePublicationFormDocumentMock).toHaveBeenCalledWith({
                publicationFormId: rows[1]?.publicationFormId,
                titleKeyword:
                    str.concessions.publication.formNames.bgAwardNotice,
            });
        });

        it("reports nothing scheduled when no published notice is missing a document", async () => {
            // Arrange
            findMissingDocumentIdsMock.mockResolvedValueOnce([]);

            // Act
            const summary = await scheduleMissingConcessionNoticeDocuments();

            // Assert
            expect(summary).toEqual({ examinedCandidates: 0, scheduled: 0 });
            expect(findManyByPublicationFormIdsMock).not.toHaveBeenCalled();
            expect(enqueuePublicationFormDocumentMock).not.toHaveBeenCalled();
        });

        it("continues to the next page while a full page leaves the sweep under its limit", async () => {
            // Arrange
            const firstPageIds = Array.from({ length: pageSize }, () =>
                createUuid(),
            );
            const rows = publicationRows(1);
            findMissingDocumentIdsMock
                .mockResolvedValueOnce(firstPageIds)
                .mockResolvedValueOnce([]);
            findManyByPublicationFormIdsMock.mockResolvedValue(rows);

            // Act
            const summary = await scheduleMissingConcessionNoticeDocuments();

            // Assert
            expect(findMissingDocumentIdsMock).toHaveBeenCalledTimes(2);
            expect(findMissingDocumentIdsMock).toHaveBeenNthCalledWith(
                2,
                expect.any(Array),
                pageSize,
                firstPageIds[pageSize - 1],
            );
            expect(summary).toEqual({
                examinedCandidates: pageSize,
                scheduled: 1,
            });
        });

        it("stops scheduling once a sweep holds the maximum number of documents", async () => {
            // Arrange
            const pageIds = Array.from({ length: pageSize }, () =>
                createUuid(),
            );
            findMissingDocumentIdsMock.mockResolvedValueOnce(pageIds);
            findManyByPublicationFormIdsMock.mockResolvedValue(
                publicationRows(pageSize + 1),
            );

            // Act
            const summary = await scheduleMissingConcessionNoticeDocuments();

            // Assert
            expect(enqueuePublicationFormDocumentMock).toHaveBeenCalledTimes(
                pageSize,
            );
            expect(findMissingDocumentIdsMock).toHaveBeenCalledTimes(1);
            expect(summary).toEqual({
                examinedCandidates: pageSize,
                scheduled: pageSize,
            });
        });
    });
});
