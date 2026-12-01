import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    attachBatchClosingDocument,
    createConcedentOfficer,
    createPublishedProcedureForOfficer,
    procedureTestingRepository,
    publicProcedureTestingRepository,
} from "@/tests/integration/public-procedure-detail-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { GET } from "./route";

const notFoundDigest = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };
const noticePublishedAt = new Date("2024-05-01T10:00:00.000Z");
const decisionDate = new Date("2024-05-02T10:00:00.000Z");

function get(procedureBatchId: string) {
    return GET(
        new Request(`http://localhost/procedures/batches/${procedureBatchId}`),
        { params: Promise.resolve({ procedureBatchId }) },
    );
}

// A published procedure that has since been terminated: every procedure of its
// registry file has ended, so the file may be closed.
async function createEndedBatch(
    label: string,
): Promise<{ readonly batchId: string }> {
    await createConcedentOfficer({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });
    const { procedureId } = await createPublishedProcedureForOfficer({
        concessionName: uniqueName(`${label} Concession`),
        publicationNumber: uniqueName("121"),
        publishedAt: noticePublishedAt,
    });
    await publicProcedureTestingRepository.createSignedTerminationDecision(
        procedureId,
        decisionDate,
    );
    const procedure = await procedureTestingRepository.findById(procedureId);
    if (!procedure?.batchId) {
        throw new Error("Expected the published procedure to be in a batch.");
    }

    return { batchId: procedure.batchId };
}

describe("GET /procedures/batches/[procedureBatchId]", () => {
    describe("success", () => {
        it("redirects an anonymous request for the closing document of a closed registry file", async () => {
            // Arrange
            const { batchId } = await createEndedBatch("BatchRoute Closed");
            const { documentId } = await attachBatchClosingDocument({
                batchId,
            });
            await procedureTestingRepository.markBatchClosed(
                batchId,
                documentId,
            );
            signOut();

            // Act
            const response = await get(batchId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });
    });

    describe("failure", () => {
        it("does not find a registry file id that is not a uuid", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get("not-a-uuid")).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find an unknown registry file", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get(createUuid())).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find a closing document for an open registry file without one", async () => {
            // Arrange
            const { batchId } = await createEndedBatch("BatchRoute NoDoc");
            signOut();

            // Act / Assert
            await expect(get(batchId)).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find a document attached to a registry file that is still open", async () => {
            // Arrange
            const { batchId } = await createEndedBatch("BatchRoute Attached");
            await attachBatchClosingDocument({ batchId });
            signOut();

            // Act / Assert
            await expect(get(batchId)).rejects.toMatchObject(notFoundDigest);
        });
    });
});
