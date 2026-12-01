import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { ProcedureStatus } from "@/modules/procedures";
import {
    createComplaintForProcedure,
    createConcedentOfficer,
    createProcedureForOfficer,
    type ProcedureComplaintStage,
    procedureTestingRepository,
} from "@/tests/integration/public-procedure-detail-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { GET } from "./route";

const notFoundDigest = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

function get(procedureComplaintId: string) {
    return GET(
        new Request(
            `http://localhost/procedures/complaints/${procedureComplaintId}`,
        ),
        { params: Promise.resolve({ procedureComplaintId }) },
    );
}

async function createComplaintOnOpenProcedure(
    stage: ProcedureComplaintStage,
): Promise<{
    readonly procedureId: string;
    readonly procedureComplaintId: string;
}> {
    await createConcedentOfficer({
        organizationName: uniqueName("ComplaintRoute Municipality"),
        concedentName: uniqueName("ComplaintRoute Concedent"),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName("ComplaintRoute Concession"),
    });
    await procedureTestingRepository.markOpenForSubmission(procedureId);
    const { procedureComplaintId } = await createComplaintForProcedure({
        procedureId,
        stage,
    });

    return { procedureId, procedureComplaintId };
}

describe("GET /procedures/complaints/[procedureComplaintId]", () => {
    describe("success", () => {
        it("redirects an anonymous request for a published complaint", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createComplaintOnOpenProcedure("published");
            signOut();

            // Act
            const response = await get(procedureComplaintId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });

        it("redirects an anonymous request for a published complaint of a completed procedure", async () => {
            // Arrange
            const { procedureId, procedureComplaintId } =
                await createComplaintOnOpenProcedure("published");
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Completed,
                null,
            );
            signOut();

            // Act
            const response = await get(procedureComplaintId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });
    });

    describe("failure", () => {
        it("does not find a complaint id that is not a uuid", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get("not-a-uuid")).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find an unknown complaint", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get(createUuid())).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it.each(["draft", "filled"] as const)(
            "does not find a %s complaint",
            async (stage) => {
                // Arrange
                const { procedureComplaintId } =
                    await createComplaintOnOpenProcedure(stage);
                signOut();

                // Act / Assert
                await expect(get(procedureComplaintId)).rejects.toMatchObject(
                    notFoundDigest,
                );
            },
        );

        it("does not find a published complaint of a procedure that is not public", async () => {
            // Arrange
            const { procedureId, procedureComplaintId } =
                await createComplaintOnOpenProcedure("published");
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Draft,
                null,
            );
            signOut();

            // Act / Assert
            await expect(get(procedureComplaintId)).rejects.toMatchObject(
                notFoundDigest,
            );
        });
    });
});
