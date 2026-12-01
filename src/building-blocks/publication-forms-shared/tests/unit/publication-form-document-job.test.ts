import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "../../../application/localization/keywords";

const { sendMock } = vi.hoisted(() => ({
    sendMock: vi.fn(),
}));

vi.mock("../../../infrastructure/queues", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("../../../infrastructure/queues")
    >()),
    getQueueClient: () => ({ send: sendMock }),
}));

import { queues } from "../../../infrastructure/queues";
import { enqueuePublicationFormDocument } from "../../application/export/publication-form-document-job";

const publicationFormId = "6f0f4c1e-0f5e-4f1a-9e2f-8b1d3c5a7e90";
const job = {
    publicationFormId,
    titleKeyword: str.procedures.publication.formNames.tedCn19,
};

beforeEach(() => {
    sendMock.mockReset();
    sendMock.mockResolvedValue("job-id");
});

describe("enqueuePublicationFormDocument", () => {
    describe("success", () => {
        it("sends the job to the publication form document queue", async () => {
            // Arrange
            const expectedQueue = queues.publicationFormDocument;

            // Act
            await enqueuePublicationFormDocument(job);

            // Assert
            expect(sendMock).toHaveBeenCalledTimes(1);
            expect(sendMock).toHaveBeenCalledWith(expectedQueue, job);
        });
    });
});
