import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
    QueueClient,
    QueueJob,
} from "@/building-blocks/infrastructure/queues";
import { queues } from "@/building-blocks/infrastructure/queues";
import type { ProcedureBatchClosingReminderEmailJob } from "../../procedure-batch-closing-reminder-email-job";
import { startProcedureBatchClosingReminderEmailWorker } from "../../procedure-batch-closing-reminder-email-worker";

const mocks = vi.hoisted(() => ({
    createProcedureBatchClosingReminderEmail: vi.fn(),
    getEmailService: vi.fn(),
    getQueueClient: vi.fn(),
    loggerInfo: vi.fn(),
    runWithUserId: vi.fn(),
    sendEmail: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/queues", async (importOriginal) => ({
    ...(await importOriginal()),
    getQueueClient: mocks.getQueueClient,
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    auditActorContext: {
        runWithUserId: mocks.runWithUserId,
    },
}));

vi.mock("@/building-blocks/infrastructure/emails", () => ({
    getEmailService: mocks.getEmailService,
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: {
        info: mocks.loggerInfo,
    },
}));

vi.mock("@/building-blocks/infrastructure/telemetry", () => ({
    applicationSpanNames: {
        procedureBatchClosingReminderEmailWorkerJobExecute:
            "procedure.batch-closing-reminder.email.job",
    },
    extractTraceContext: (_carrier: unknown, run: () => unknown) => run(),
    runWithSpan: (
        _spanName: string,
        _attributes: unknown,
        run: () => unknown,
    ) => run(),
}));

vi.mock("../../procedure-batch-closing-reminder-email-builder", () => ({
    createProcedureBatchClosingReminderEmail:
        mocks.createProcedureBatchClosingReminderEmail,
}));

const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const currentUserId = "22222222-2222-7222-8222-222222222222";
const workerId = "worker-email-1";
const email = { to: ["service@sofia.example.test"], subject: "Reminder" };
const jobData: ProcedureBatchClosingReminderEmailJob = {
    concedentOrganizationId,
    concedentName: "Sofia Municipality",
    to: ["service@sofia.example.test"],
    bcc: [],
    batches: [{ id: "batch-1" }, { id: "batch-2" }] as never,
};

const queueClientMock = {
    start: vi.fn(),
    ensureQueues: vi.fn(),
    work: vi.fn(),
};

function captureWorkHandler(): (
    job: QueueJob<ProcedureBatchClosingReminderEmailJob>,
) => Promise<void> {
    const [, , handler] = queueClientMock.work.mock.calls[0];

    return handler as (
        job: QueueJob<ProcedureBatchClosingReminderEmailJob>,
    ) => Promise<void>;
}

beforeEach(() => {
    vi.clearAllMocks();
    queueClientMock.start.mockResolvedValue(undefined);
    queueClientMock.ensureQueues.mockResolvedValue(undefined);
    queueClientMock.work.mockResolvedValue(workerId);
    mocks.getQueueClient.mockReturnValue(queueClientMock);
    mocks.getEmailService.mockReturnValue({ sendEmail: mocks.sendEmail });
    mocks.sendEmail.mockResolvedValue(undefined);
    mocks.createProcedureBatchClosingReminderEmail.mockResolvedValue(email);
    mocks.runWithUserId.mockImplementation(
        (_userId: string, run: () => Promise<void>) => run(),
    );
});

describe("startProcedureBatchClosingReminderEmailWorker", () => {
    describe("success", () => {
        it("consumes the e-mail queue with the default polling interval using the default queue client", async () => {
            // Arrange
            const expectedWorkOptions = {
                batchSize: 5,
                localConcurrency: 5,
                pollingIntervalSeconds: 5,
            };

            // Act
            const result =
                await startProcedureBatchClosingReminderEmailWorker();

            // Assert
            expect(mocks.getQueueClient).toHaveBeenCalledTimes(1);
            expect(queueClientMock.start).toHaveBeenCalledTimes(1);
            expect(queueClientMock.ensureQueues).toHaveBeenCalledTimes(1);
            expect(queueClientMock.work).toHaveBeenCalledWith(
                queues.procedureBatchClosingReminderEmail,
                expectedWorkOptions,
                expect.any(Function),
            );
            expect(result).toBe(workerId);
        });

        it("uses the polling interval and queue client it is given", async () => {
            // Arrange
            const queueClient = queueClientMock as unknown as QueueClient;
            const pollingIntervalSeconds = 12;

            // Act
            await startProcedureBatchClosingReminderEmailWorker({
                pollingIntervalSeconds,
                queueClient,
            });

            // Assert
            expect(mocks.getQueueClient).not.toHaveBeenCalled();
            expect(queueClientMock.work).toHaveBeenCalledWith(
                queues.procedureBatchClosingReminderEmail,
                expect.objectContaining({ pollingIntervalSeconds }),
                expect.any(Function),
            );
        });

        it("sends the reminder e-mail of a job under its enqueuing user and logs it", async () => {
            // Arrange
            await startProcedureBatchClosingReminderEmailWorker();
            const handler = captureWorkHandler();

            // Act
            await handler({
                currentUserId,
                data: jobData,
                id: "job-1",
                name: "procedure-batch-closing-reminder-email",
            });

            // Assert
            expect(mocks.runWithUserId).toHaveBeenCalledWith(
                currentUserId,
                expect.any(Function),
            );
            expect(
                mocks.createProcedureBatchClosingReminderEmail,
            ).toHaveBeenCalledWith(jobData);
            expect(mocks.sendEmail).toHaveBeenCalledWith(email);
            expect(mocks.loggerInfo).toHaveBeenCalledWith(
                "procedures.batch-closing-reminder.email-sent",
                {
                    concedentOrganizationId,
                    batchCount: 2,
                },
            );
        });
    });

    describe("failure", () => {
        it("does not log the reminder as sent when the e-mail cannot be sent", async () => {
            // Arrange
            const sendError = new Error("SMTP relay unavailable");
            mocks.sendEmail.mockRejectedValue(sendError);
            await startProcedureBatchClosingReminderEmailWorker();
            const handler = captureWorkHandler();

            // Act
            const act = handler({
                currentUserId,
                data: jobData,
                id: "job-1",
                name: "procedure-batch-closing-reminder-email",
            });

            // Assert
            await expect(act).rejects.toBe(sendError);
            expect(mocks.loggerInfo).not.toHaveBeenCalled();
        });
    });
});
