import { beforeEach, describe, expect, it, vi } from "vitest";

const { sendManyMock, getQueueClientMock } = vi.hoisted(() => ({
    sendManyMock: vi.fn(),
    getQueueClientMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/queues", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/infrastructure/queues")
    >()),
    getQueueClient: getQueueClientMock,
}));

import { queues } from "@/building-blocks/infrastructure/queues";
import type { SubscriptionDigestEmailJob } from "../../subscription-digest-email-job";
import { enqueueSubscriptionDigestEmails } from "../../subscription-digest-email-job";

function buildJob(emailSubscriptionId: string): SubscriptionDigestEmailJob {
    return {
        digestRunId: "digest-run-1",
        emailSubscriptionId,
        to: `${emailSubscriptionId}@example.test`,
        locale: "bg",
        newProcedures: [],
        changedProcedures: [],
        newConcessions: [],
        changedConcessions: [],
    } as unknown as SubscriptionDigestEmailJob;
}

beforeEach(() => {
    vi.resetAllMocks();
    getQueueClientMock.mockReturnValue({ sendMany: sendManyMock });
    sendManyMock.mockResolvedValue(undefined);
});

describe("enqueueSubscriptionDigestEmails", () => {
    describe("success", () => {
        it("enqueues every digest email job on the digest email queue in one batch", async () => {
            // Arrange
            const jobs = [buildJob("sub-1"), buildJob("sub-2")];

            // Act
            await enqueueSubscriptionDigestEmails(jobs);

            // Assert
            expect(sendManyMock).toHaveBeenCalledTimes(1);
            expect(sendManyMock).toHaveBeenCalledWith(
                queues.subscriptionDigestEmail,
                jobs,
            );
        });
    });
});
