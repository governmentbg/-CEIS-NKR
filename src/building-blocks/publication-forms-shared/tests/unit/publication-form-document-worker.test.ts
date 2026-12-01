import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { keywords } from "../../../domain/domain-keywords";
import { failure, failureKind, success } from "../../../domain/result";
import type { QueueClient, QueueJob } from "../../../infrastructure/queues";
import type { PublicationFormDocumentJob } from "../../application/export/publication-form-document-job";

const { getQueueClientMock, loggerMock, storePublishedNoticeDocumentMock } =
    vi.hoisted(() => ({
        getQueueClientMock: vi.fn(),
        loggerMock: {
            error: vi.fn(),
            info: vi.fn(),
        },
        storePublishedNoticeDocumentMock: vi.fn(),
    }));

vi.mock("../../../infrastructure/queues", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("../../../infrastructure/queues")
    >()),
    getQueueClient: getQueueClientMock,
}));

vi.mock("../../../infrastructure/logging", () => ({
    logger: loggerMock,
}));

vi.mock("../../application/export/store-published-notice-document", () => ({
    storePublishedNoticeDocument: storePublishedNoticeDocumentMock,
}));

import { queues } from "../../../infrastructure/queues";
import { startPublicationFormDocumentWorker } from "../../workers/publication-form-document-worker";

type WorkHandler = (job: QueueJob<PublicationFormDocumentJob>) => Promise<void>;

type QueueClientMock = QueueClient & {
    readonly work: ReturnType<typeof vi.fn>;
};

const workerId = "worker-1";
const titleKeyword = keywords.publicationForms.errors.notFound;

function createQueueClientMock(): QueueClientMock {
    return {
        start: vi.fn().mockResolvedValue(undefined),
        stop: vi.fn(),
        ensureQueues: vi.fn().mockResolvedValue(undefined),
        send: vi.fn(),
        sendMany: vi.fn(),
        schedule: vi.fn(),
        work: vi.fn().mockResolvedValue(workerId),
    } as unknown as QueueClientMock;
}

function readRegisteredHandler(queueClient: QueueClientMock): WorkHandler {
    return queueClient.work.mock.calls[0][2] as WorkHandler;
}

function buildJob(
    data: PublicationFormDocumentJob,
): QueueJob<PublicationFormDocumentJob> {
    return {
        id: "job-1",
        name: "publication-form-document",
        data,
        currentUserId: "user-1",
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("startPublicationFormDocumentWorker", () => {
    describe("success", () => {
        it("starts the queue client, ensures the queues and consumes the document queue with default options", async () => {
            // Arrange
            const queueClient = createQueueClientMock();

            // Act
            const id = await startPublicationFormDocumentWorker({
                queueClient,
            });

            // Assert
            expect(id).toBe(workerId);
            expect(queueClient.start).toHaveBeenCalledTimes(1);
            expect(queueClient.ensureQueues).toHaveBeenCalledTimes(1);
            expect(queueClient.work).toHaveBeenCalledWith(
                queues.publicationFormDocument,
                {
                    batchSize: 1,
                    localConcurrency: 1,
                    pollingIntervalSeconds: 5,
                },
                expect.any(Function),
            );
        });

        it("passes the supplied worker options to the queue client", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            const batchSize = 4;
            const localConcurrency = 2;
            const pollingIntervalSeconds = 30;

            // Act
            await startPublicationFormDocumentWorker({
                queueClient,
                batchSize,
                localConcurrency,
                pollingIntervalSeconds,
            });

            // Assert
            expect(queueClient.work).toHaveBeenCalledWith(
                queues.publicationFormDocument,
                { batchSize, localConcurrency, pollingIntervalSeconds },
                expect.any(Function),
            );
        });

        it("uses the shared queue client when none is supplied", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            getQueueClientMock.mockReturnValue(queueClient);

            // Act
            const id = await startPublicationFormDocumentWorker();

            // Assert
            expect(getQueueClientMock).toHaveBeenCalledTimes(1);
            expect(queueClient.work).toHaveBeenCalledTimes(1);
            expect(id).toBe(workerId);
        });

        it("generates the document for a job and logs it as generated", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            const data: PublicationFormDocumentJob = {
                publicationFormId: "form-1",
                titleKeyword,
                titleValues: { year: 2026 },
            };
            const documentId = "document-1";
            const fileName = "notice.pdf";
            storePublishedNoticeDocumentMock.mockResolvedValue(
                success({ documentId, fileName }),
            );
            await startPublicationFormDocumentWorker({ queueClient });

            // Act
            await readRegisteredHandler(queueClient)(buildJob(data));

            // Assert
            expect(storePublishedNoticeDocumentMock).toHaveBeenCalledWith({
                publicationFormId: data.publicationFormId,
                titleKeyword: data.titleKeyword,
                titleValues: data.titleValues,
            });
            expect(loggerMock.info).toHaveBeenCalledWith(
                "publication-forms.document.generated",
                { publicationFormId: data.publicationFormId, documentId },
            );
            expect(loggerMock.error).not.toHaveBeenCalled();
        });

        it("logs a rejected generation as an error and completes the job", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            const data: PublicationFormDocumentJob = {
                publicationFormId: "form-2",
                titleKeyword,
            };
            const messageKeyword = keywords.publicationForms.errors.invalid;
            storePublishedNoticeDocumentMock.mockResolvedValue(
                failure({
                    kind: failureKind.validation,
                    messageKeyword,
                    resource: data.publicationFormId,
                }),
            );
            await startPublicationFormDocumentWorker({ queueClient });

            // Act
            const handled = readRegisteredHandler(queueClient)(buildJob(data));

            // Assert
            await expect(handled).resolves.toBeUndefined();
            expect(loggerMock.error).toHaveBeenCalledWith(
                expect.objectContaining({
                    message:
                        "The published notice document could not be produced.",
                }),
                "publication-forms.document.generation-rejected",
                { publicationFormId: data.publicationFormId, messageKeyword },
            );
            expect(loggerMock.info).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("lets a thrown render error propagate so the queue retries the job", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            const data: PublicationFormDocumentJob = {
                publicationFormId: "form-3",
                titleKeyword,
            };
            const renderError = new Error("render service unavailable");
            storePublishedNoticeDocumentMock.mockRejectedValue(renderError);
            await startPublicationFormDocumentWorker({ queueClient });

            // Act
            const handled = readRegisteredHandler(queueClient)(buildJob(data));

            // Assert
            await expect(handled).rejects.toBe(renderError);
            expect(loggerMock.info).not.toHaveBeenCalled();
            expect(loggerMock.error).not.toHaveBeenCalled();
        });
    });
});
