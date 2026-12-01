import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { ProcedureStatus } from "@/modules/procedures";
import {
    addDecisionToComplaint,
    createComplaintForProcedure,
    createConcedentOfficer,
    createProcedureForOfficer,
    procedureComplaintTestingRepository,
    procedureTestingRepository,
} from "@/tests/integration/public-procedure-detail-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { GET } from "./route";

const notFoundDigest = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

function get(decisionId: string) {
    return GET(
        new Request(
            `http://localhost/procedures/complaint-decisions/${decisionId}`,
        ),
        { params: Promise.resolve({ decisionId }) },
    );
}

async function createDecisionOnOpenProcedure(): Promise<{
    readonly procedureId: string;
    readonly procedureComplaintId: string;
    readonly decisionId: string;
}> {
    await createConcedentOfficer({
        organizationName: uniqueName("DecisionRoute Municipality"),
        concedentName: uniqueName("DecisionRoute Concedent"),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName("DecisionRoute Concession"),
    });
    await procedureTestingRepository.markOpenForSubmission(procedureId);
    const { procedureComplaintId } = await createComplaintForProcedure({
        procedureId,
        stage: "published",
    });
    const { decisionId } = await addDecisionToComplaint({
        procedureComplaintId,
    });

    return { procedureId, procedureComplaintId, decisionId };
}

describe("GET /procedures/complaint-decisions/[decisionId]", () => {
    describe("success", () => {
        it("redirects an anonymous request for a decision on a published complaint", async () => {
            // Arrange
            const { decisionId } = await createDecisionOnOpenProcedure();
            signOut();

            // Act
            const response = await get(decisionId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });
    });

    describe("failure", () => {
        it("does not find a decision id that is not a uuid", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get("not-a-uuid")).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find an unknown decision", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get(createUuid())).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find a decision of a complaint that is not published", async () => {
            // Arrange
            const { procedureComplaintId, decisionId } =
                await createDecisionOnOpenProcedure();
            await procedureComplaintTestingRepository.setStatus(
                procedureComplaintId,
                "FILLED",
            );
            signOut();

            // Act / Assert
            await expect(get(decisionId)).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find a decision of a procedure that is not public", async () => {
            // Arrange
            const { procedureId, decisionId } =
                await createDecisionOnOpenProcedure();
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Draft,
                null,
            );
            signOut();

            // Act / Assert
            await expect(get(decisionId)).rejects.toMatchObject(notFoundDigest);
        });
    });
});
