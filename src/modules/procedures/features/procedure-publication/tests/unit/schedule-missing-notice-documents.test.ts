import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared";
import { procedurePublicationFormKeys } from "../../domain/procedure-publication";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";

const {
    findPublishedIdsMissingDocumentMock,
    findManyPublicationsMock,
    findCorrigendaMissingNoticeMock,
    findUnpairedCorrigendaMock,
    enqueueMock,
    enqueueCorrigendumNoticeMock,
    logWarnMock,
    logErrorMock,
} = vi.hoisted(() => ({
    findPublishedIdsMissingDocumentMock: vi.fn(),
    findManyPublicationsMock: vi.fn(),
    findCorrigendaMissingNoticeMock: vi.fn(),
    findUnpairedCorrigendaMock: vi.fn(),
    enqueueMock: vi.fn(),
    enqueueCorrigendumNoticeMock: vi.fn(),
    logWarnMock: vi.fn(),
    logErrorMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/infrastructure/database")
    >()),
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/infrastructure/logging", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/infrastructure/logging")
    >()),
    logger: { warn: logWarnMock, error: logErrorMock },
}));
vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    enqueuePublicationFormDocument: enqueueMock,
    publicationFormReadOnlyRepository: {
        findPublishedIdsMissingExportedDocument:
            findPublishedIdsMissingDocumentMock,
    },
}));
vi.mock(
    "../../infrastructure/procedure-publication-read-only-repository",
    () => ({
        procedurePublicationReadOnlyRepository: {
            findManyByPublicationFormIds: findManyPublicationsMock,
            findPublishedCorrigendaMissingCorrigendumNotice:
                findCorrigendaMissingNoticeMock,
            findUnpairedCorrigendaMissingCorrigendumNotice:
                findUnpairedCorrigendaMock,
        },
    }),
);
vi.mock(
    "../../application/procedure-corrigendum-notice/procedure-corrigendum-notice-document-job",
    () => ({
        enqueueProcedureCorrigendumNoticeDocument: enqueueCorrigendumNoticeMock,
    }),
);

const { scheduleMissingNoticeDocuments } = await import(
    "../../application/schedule-missing-notice-documents/schedule-missing-notice-documents"
);

const candidatePageSize = 100;
const maxDocumentsPerSweep = 100;
const maxCandidatePages = 10;
const reservedCorrigendumNoticesPerSweep = 20;
const noticeDocumentsShare =
    maxDocumentsPerSweep - reservedCorrigendumNoticesPerSweep;
const maxLoggedUnpairedCorrigenda = 100;
const titleKeyword = str.procedures.publication.formNames.tedCn19;

function publicationOf(publicationFormId: string) {
    return {
        publicationFormId,
        formKey: TedPublicationFormKey.ConcessionNotice,
        kind: ProcedurePublicationKind.ConcessionNotice,
    };
}

function fullCandidatePage(): string[] {
    return Array.from({ length: candidatePageSize }, () => createUuid());
}

beforeEach(() => {
    vi.clearAllMocks();
    findPublishedIdsMissingDocumentMock.mockResolvedValue([]);
    findManyPublicationsMock.mockResolvedValue([]);
    findCorrigendaMissingNoticeMock.mockResolvedValue([]);
    findUnpairedCorrigendaMock.mockResolvedValue([]);
});

describe("scheduleMissingNoticeDocuments", () => {
    describe("success", () => {
        it("schedules nothing when no published notice is missing its document", async () => {
            // Arrange
            findPublishedIdsMissingDocumentMock.mockResolvedValue([]);

            // Act
            const summary = await scheduleMissingNoticeDocuments();

            // Assert
            expect(summary).toEqual({ examinedCandidates: 0, scheduled: 0 });
            expect(findManyPublicationsMock).not.toHaveBeenCalled();
            expect(enqueueMock).not.toHaveBeenCalled();
        });

        it("enqueues a document job with the title keyword for each missing publication", async () => {
            // Arrange
            const firstFormId = createUuid();
            const secondFormId = createUuid();
            findPublishedIdsMissingDocumentMock.mockResolvedValue([
                firstFormId,
                secondFormId,
            ]);
            findManyPublicationsMock.mockResolvedValue([
                publicationOf(firstFormId),
                publicationOf(secondFormId),
            ]);

            // Act
            const summary = await scheduleMissingNoticeDocuments();

            // Assert
            expect(summary).toEqual({ examinedCandidates: 2, scheduled: 2 });
            expect(findPublishedIdsMissingDocumentMock).toHaveBeenCalledWith(
                procedurePublicationFormKeys,
                candidatePageSize,
                undefined,
            );
            expect(findManyPublicationsMock).toHaveBeenCalledWith([
                firstFormId,
                secondFormId,
            ]);
            expect(enqueueMock).toHaveBeenCalledTimes(2);
            expect(enqueueMock).toHaveBeenNthCalledWith(1, {
                publicationFormId: firstFormId,
                titleKeyword,
            });
            expect(enqueueMock).toHaveBeenNthCalledWith(2, {
                publicationFormId: secondFormId,
                titleKeyword,
            });
        });

        it("pages past a full candidate page and resumes after its last form id", async () => {
            // Arrange
            const firstPage = fullCandidatePage();
            const lastFormOfFirstPage = firstPage[candidatePageSize - 1];
            const secondPageFormId = createUuid();
            findPublishedIdsMissingDocumentMock
                .mockResolvedValueOnce(firstPage)
                .mockResolvedValueOnce([secondPageFormId]);
            findManyPublicationsMock
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([publicationOf(secondPageFormId)]);

            // Act
            const summary = await scheduleMissingNoticeDocuments();

            // Assert
            expect(summary).toEqual({
                examinedCandidates: candidatePageSize + 1,
                scheduled: 1,
            });
            expect(findPublishedIdsMissingDocumentMock).toHaveBeenNthCalledWith(
                2,
                procedurePublicationFormKeys,
                candidatePageSize,
                lastFormOfFirstPage,
            );
            expect(enqueueMock).toHaveBeenCalledTimes(1);
            expect(enqueueMock).toHaveBeenCalledWith({
                publicationFormId: secondPageFormId,
                titleKeyword,
            });
        });

        it("stops scheduling notice documents at their share of the sweep and leaves the rest for the next run", async () => {
            // Arrange
            findPublishedIdsMissingDocumentMock.mockResolvedValue(
                fullCandidatePage(),
            );
            findManyPublicationsMock.mockResolvedValue(
                Array.from({ length: maxDocumentsPerSweep + 1 }, () =>
                    publicationOf(createUuid()),
                ),
            );

            // Act
            const summary = await scheduleMissingNoticeDocuments();

            // Assert
            expect(summary).toEqual({
                examinedCandidates: candidatePageSize,
                scheduled: noticeDocumentsShare,
            });
            expect(enqueueMock).toHaveBeenCalledTimes(noticeDocumentsShare);
            expect(findPublishedIdsMissingDocumentMock).toHaveBeenCalledTimes(
                1,
            );
        });

        it("keeps room for correction notices behind a full backlog of notice documents", async () => {
            // Arrange
            findPublishedIdsMissingDocumentMock.mockResolvedValue(
                fullCandidatePage(),
            );
            findManyPublicationsMock.mockResolvedValue(
                Array.from({ length: maxDocumentsPerSweep + 1 }, () =>
                    publicationOf(createUuid()),
                ),
            );
            findCorrigendaMissingNoticeMock.mockResolvedValue(
                Array.from({ length: reservedCorrigendumNoticesPerSweep }, () =>
                    createUuid(),
                ),
            );

            // Act
            const summary = await scheduleMissingNoticeDocuments();

            // Assert
            expect(summary.scheduled).toBe(maxDocumentsPerSweep);
            expect(findCorrigendaMissingNoticeMock).toHaveBeenCalledWith(
                BgPublicationFormKey.ProcedureOpeningNotice,
                reservedCorrigendumNoticesPerSweep,
            );
            expect(enqueueCorrigendumNoticeMock).toHaveBeenCalledTimes(
                reservedCorrigendumNoticesPerSweep,
            );
        });

        it("stops after the candidate page limit when every page stays full", async () => {
            // Arrange
            findPublishedIdsMissingDocumentMock.mockResolvedValue(
                fullCandidatePage(),
            );

            // Act
            const summary = await scheduleMissingNoticeDocuments();

            // Assert
            expect(findPublishedIdsMissingDocumentMock).toHaveBeenCalledTimes(
                maxCandidatePages,
            );
            expect(summary).toEqual({
                examinedCandidates: candidatePageSize * maxCandidatePages,
                scheduled: 0,
            });
            expect(enqueueMock).not.toHaveBeenCalled();
        });

        it("schedules the correction notice of each renderable published below-threshold corrigendum", async () => {
            // Arrange
            const linkedId = createUuid();
            const inFlightId = createUuid();
            findCorrigendaMissingNoticeMock.mockResolvedValue([
                linkedId,
                inFlightId,
            ]);

            // Act
            const summary = await scheduleMissingNoticeDocuments();

            // Assert
            expect(summary).toEqual({ examinedCandidates: 2, scheduled: 2 });
            expect(findCorrigendaMissingNoticeMock).toHaveBeenCalledWith(
                BgPublicationFormKey.ProcedureOpeningNotice,
                maxDocumentsPerSweep,
            );
            expect(enqueueCorrigendumNoticeMock).toHaveBeenCalledWith({
                procedurePublicationId: linkedId,
            });
            expect(enqueueCorrigendumNoticeMock).toHaveBeenCalledWith({
                procedurePublicationId: inFlightId,
            });
        });

        it("still schedules renderable corrigenda when the unpaired-corrigenda check fails", async () => {
            // Arrange
            const linkedId = createUuid();
            const checkError = new Error("unpaired check failed");
            findCorrigendaMissingNoticeMock.mockResolvedValue([linkedId]);
            findUnpairedCorrigendaMock.mockRejectedValue(checkError);

            // Act
            const summary = await scheduleMissingNoticeDocuments();

            // Assert
            expect(summary).toEqual({ examinedCandidates: 1, scheduled: 1 });
            expect(enqueueCorrigendumNoticeMock).toHaveBeenCalledWith({
                procedurePublicationId: linkedId,
            });
            expect(logErrorMock).toHaveBeenCalledWith(
                checkError,
                "procedures.corrigendum-notice.unpaired-corrigenda-check-failed",
            );
            expect(logWarnMock).not.toHaveBeenCalled();
        });

        it("reports an applied corrigendum that no decision is linked to without scheduling it", async () => {
            // Arrange
            const unpairedId = createUuid();
            findUnpairedCorrigendaMock.mockResolvedValue([unpairedId]);

            // Act
            const summary = await scheduleMissingNoticeDocuments();

            // Assert
            expect(summary).toEqual({ examinedCandidates: 1, scheduled: 0 });
            expect(findUnpairedCorrigendaMock).toHaveBeenCalledWith(
                BgPublicationFormKey.ProcedureOpeningNotice,
                maxLoggedUnpairedCorrigenda,
            );
            expect(enqueueCorrigendumNoticeMock).not.toHaveBeenCalled();
            expect(logWarnMock).toHaveBeenCalledWith(
                "procedures.corrigendum-notice.unpaired-corrigenda",
                { procedurePublicationIds: unpairedId },
            );
        });
    });
});
