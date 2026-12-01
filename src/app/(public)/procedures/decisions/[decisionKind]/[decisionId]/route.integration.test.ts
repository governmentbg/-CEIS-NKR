import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { SignedDecisionKind } from "@/modules/procedures";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
    procedureTestingRepository,
    publicProcedureTestingRepository,
} from "@/tests/integration/public-procedure-detail-initial-data-factory";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { GET } from "./route";

const notFoundDigest = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };
const decisionDate = new Date("2024-05-02T10:00:00.000Z");
const signedStatus = "SIGNED";
const draftStatus = "DRAFT";
const secondRankedSelectionKind = "SECOND_RANKED";

function get(decisionKind: string, decisionId: string) {
    return GET(
        new Request(
            `http://localhost/procedures/decisions/${decisionKind}/${decisionId}`,
        ),
        { params: Promise.resolve({ decisionKind, decisionId }) },
    );
}

async function createOpenProcedureWithSignedFile(): Promise<{
    readonly procedureId: string;
    readonly signedDocumentId: string;
}> {
    await createConcedentOfficer({
        organizationName: uniqueName("DecisionRoute Municipality"),
        concedentName: uniqueName("DecisionRoute Concedent"),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName("DecisionRoute Concession"),
    });
    const { documentId } = await createPublicImageDocument({
        scopeId: procedureId,
    });
    await procedureTestingRepository.markOpenForSubmission(procedureId);

    return { procedureId, signedDocumentId: documentId };
}

describe("GET /procedures/decisions/[decisionKind]/[decisionId]", () => {
    describe("success", () => {
        it("redirects an anonymous request for a signed opening decision", async () => {
            // Arrange
            const { procedureId, signedDocumentId } =
                await createOpenProcedureWithSignedFile();
            const { decisionId } =
                await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                    procedureId,
                    { status: signedStatus, signedDocumentId, decisionDate },
                );
            signOut();

            // Act
            const response = await get(SignedDecisionKind.Opening, decisionId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });

        it("redirects an anonymous request for a signed second-place selection decision", async () => {
            // Arrange
            const { procedureId, signedDocumentId } =
                await createOpenProcedureWithSignedFile();
            const { decisionId } =
                await publicProcedureTestingRepository.createConcessionaireSelectionDecision(
                    procedureId,
                    {
                        status: signedStatus,
                        kind: secondRankedSelectionKind,
                        signedDocumentId,
                        decisionDate,
                    },
                );
            signOut();

            // Act
            const response = await get(
                SignedDecisionKind.SecondRankConcessionaireSelection,
                decisionId,
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });

        it("redirects an anonymous request for a signed termination decision", async () => {
            // Arrange
            const { procedureId, signedDocumentId } =
                await createOpenProcedureWithSignedFile();
            const { decisionId } =
                await publicProcedureTestingRepository.createSignedTerminationDecision(
                    procedureId,
                    decisionDate,
                    signedDocumentId,
                );
            signOut();

            // Act
            const response = await get(
                SignedDecisionKind.Termination,
                decisionId,
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });
    });

    describe("failure", () => {
        it("does not find an unknown decision kind", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get("COMPLAINT", createUuid())).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find a decision id that is not a uuid", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(
                get(SignedDecisionKind.Opening, "not-a-uuid"),
            ).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find an unsigned decision", async () => {
            // Arrange
            const { procedureId, signedDocumentId } =
                await createOpenProcedureWithSignedFile();
            const { decisionId } =
                await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                    procedureId,
                    { status: draftStatus, signedDocumentId, decisionDate },
                );
            signOut();

            // Act / Assert
            await expect(
                get(SignedDecisionKind.Opening, decisionId),
            ).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find a signed decision whose signed document id answers to no document", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedureWithSignedFile();
            const { decisionId } =
                await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                    procedureId,
                    {
                        status: signedStatus,
                        signedDocumentId: createUuid(),
                        decisionDate,
                    },
                );
            signOut();

            // Act / Assert
            await expect(
                get(SignedDecisionKind.Opening, decisionId),
            ).rejects.toMatchObject(notFoundDigest);
        });
    });
});
