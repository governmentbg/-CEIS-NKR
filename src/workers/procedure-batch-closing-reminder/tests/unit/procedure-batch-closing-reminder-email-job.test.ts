import { beforeEach, describe, expect, it, vi } from "vitest";

import { queues } from "@/building-blocks/infrastructure/queues";
import type { ProcedureBatchClosingReminderEmailJob } from "../../procedure-batch-closing-reminder-email-job";
import { enqueueProcedureBatchClosingReminderEmails } from "../../procedure-batch-closing-reminder-email-job";

const mocks = vi.hoisted(() => ({
    sendMany: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/queues", async (importOriginal) => ({
    ...(await importOriginal()),
    getQueueClient: () => ({ sendMany: mocks.sendMany }),
}));

const jobs: readonly ProcedureBatchClosingReminderEmailJob[] = [
    {
        concedentOrganizationId: "11111111-1111-7111-8111-111111111111",
        concedentName: "Sofia Municipality",
        to: ["service@sofia.example.test"],
        bcc: ["registry-admin@example.test"],
        batches: [],
    },
];

beforeEach(() => {
    vi.clearAllMocks();
});

describe("enqueueProcedureBatchClosingReminderEmails", () => {
    describe("success", () => {
        it("queues one e-mail job per concedent on the closing reminder e-mail queue", async () => {
            // Arrange
            const queueName = queues.procedureBatchClosingReminderEmail;

            // Act
            await enqueueProcedureBatchClosingReminderEmails(jobs);

            // Assert
            expect(mocks.sendMany).toHaveBeenCalledWith(queueName, jobs);
        });
    });
});
