import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
    QueueClient,
    QueueJob,
} from "@/building-blocks/infrastructure/queues";
import type { SubscriptionDigestEmailJob } from "../../subscription-digest-email-job";

const {
    getQueueClientMock,
    getEmailServiceMock,
    sendEmailMock,
    createSubscriptionDigestEmailMock,
    loggerMock,
} = vi.hoisted(() => ({
    getQueueClientMock: vi.fn(),
    getEmailServiceMock: vi.fn(),
    sendEmailMock: vi.fn(),
    createSubscriptionDigestEmailMock: vi.fn(),
    loggerMock: {
        info: vi.fn(),
    },
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        auditActorContext: {
            runWithUserId: (_userId: string, operation: () => unknown) =>
                operation(),
        },
    }),
);

vi.mock("@/building-blocks/infrastructure/emails", () => ({
    getEmailService: getEmailServiceMock,
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: loggerMock,
}));

vi.mock("@/building-blocks/infrastructure/queues", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/infrastructure/queues")
    >()),
    getQueueClient: getQueueClientMock,
}));

vi.mock("../../subscription-digest-email-builder", () => ({
    createSubscriptionDigestEmail: createSubscriptionDigestEmailMock,
}));

import { queues } from "@/building-blocks/infrastructure/queues";
import { startSubscriptionDigestEmailWorker } from "../../subscription-digest-email-worker";

type WorkHandler = (job: QueueJob<SubscriptionDigestEmailJob>) => Promise<void>;

const workerId = "worker-1";

function createQueueClientMock() {
    return {
        start: vi.fn().mockResolvedValue(undefined),
        ensureQueues: vi.fn().mockResolvedValue(undefined),
        work: vi.fn().mockResolvedValue(workerId),
    };
}

function readRegisteredHandler(
    queueClient: ReturnType<typeof createQueueClientMock>,
): WorkHandler {
    return queueClient.work.mock.calls[0][2] as WorkHandler;
}

function buildJob(
    data: SubscriptionDigestEmailJob,
): QueueJob<SubscriptionDigestEmailJob> {
    return {
        id: "job-1",
        name: "subscription-digest-email",
        data,
        currentUserId: "system",
    };
}

const digestJob = {
    digestRunId: "digest-run-1",
    emailSubscriptionId: "sub-1",
    to: "sub-1@example.test",
    locale: "bg",
    newProcedures: [],
    changedProcedures: [],
    newConcessions: [],
    changedConcessions: [],
} as unknown as SubscriptionDigestEmailJob;

beforeEach(() => {
    vi.resetAllMocks();
    getEmailServiceMock.mockReturnValue({ sendEmail: sendEmailMock });
    sendEmailMock.mockResolvedValue(undefined);
    createSubscriptionDigestEmailMock.mockResolvedValue({ to: digestJob.to });
});

describe("startSubscriptionDigestEmailWorker", () => {
    describe("success", () => {
        it("consumes the digest email queue with the default options on the shared queue client", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            getQueueClientMock.mockReturnValue(queueClient);

            // Act
            const id = await startSubscriptionDigestEmailWorker();

            // Assert
            expect(id).toBe(workerId);
            expect(queueClient.start).toHaveBeenCalledTimes(1);
            expect(queueClient.ensureQueues).toHaveBeenCalledTimes(1);
            expect(queueClient.work).toHaveBeenCalledWith(
                queues.subscriptionDigestEmail,
                {
                    batchSize: 5,
                    localConcurrency: 5,
                    pollingIntervalSeconds: 5,
                },
                expect.any(Function),
            );
        });

        it("consumes the digest email queue with the supplied queue client and options", async () => {
            // Arrange
            const queueClient = createQueueClientMock();

            // Act
            await startSubscriptionDigestEmailWorker({
                queueClient: queueClient as unknown as QueueClient,
                batchSize: 2,
                localConcurrency: 1,
                pollingIntervalSeconds: 10,
            });

            // Assert
            expect(getQueueClientMock).not.toHaveBeenCalled();
            expect(queueClient.work).toHaveBeenCalledWith(
                queues.subscriptionDigestEmail,
                {
                    batchSize: 2,
                    localConcurrency: 1,
                    pollingIntervalSeconds: 10,
                },
                expect.any(Function),
            );
        });

        it("builds and sends the digest email for a job and logs it as sent", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            await startSubscriptionDigestEmailWorker({
                queueClient: queueClient as unknown as QueueClient,
            });

            // Act
            await readRegisteredHandler(queueClient)(buildJob(digestJob));

            // Assert
            expect(createSubscriptionDigestEmailMock).toHaveBeenCalledWith(
                digestJob,
            );
            expect(sendEmailMock).toHaveBeenCalledWith({ to: digestJob.to });
            expect(loggerMock.info).toHaveBeenCalledWith(
                "subscriptions.digest.email-sent",
                { emailSubscriptionId: digestJob.emailSubscriptionId },
            );
        });
    });

    describe("failure", () => {
        it("lets a send error propagate so the job is marked failed and nothing is logged as sent", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            await startSubscriptionDigestEmailWorker({
                queueClient: queueClient as unknown as QueueClient,
            });
            const sendError = new Error("smtp relay refused");
            sendEmailMock.mockRejectedValue(sendError);

            // Act
            const handling = readRegisteredHandler(queueClient)(
                buildJob(digestJob),
            );

            // Assert
            await expect(handling).rejects.toBe(sendError);
            expect(loggerMock.info).not.toHaveBeenCalled();
        });
    });
});
