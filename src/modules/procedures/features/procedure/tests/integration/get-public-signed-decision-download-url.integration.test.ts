import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createProcedureAmendmentAction } from "../../application/create-procedure-amendment/create-procedure-amendment.action";
import { getPublicSignedDecisionDownloadUrl } from "../../application/get-public-signed-decision-download-url/get-public-signed-decision-download-url";
import { SignedDecisionKind } from "../../domain/signed-decision-kind";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
    createPublishedProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";
import { publicProcedureTestingRepository } from "./public-procedure-testing-repository";

const decisionDate = new Date("2024-05-02T10:00:00.000Z");
const signedStatus = "SIGNED";
const draftStatus = "DRAFT";

async function createOpenProcedure(): Promise<{
    readonly procedureId: string;
}> {
    await createConcedentOfficer({
        organizationName: uniqueName("SignedDecision Municipality"),
        concedentName: uniqueName("SignedDecision Concedent"),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName("SignedDecision Concession"),
    });
    await procedureTestingRepository.markOpenForSubmission(procedureId);

    return { procedureId };
}

async function createSignedFile(scopeId: string): Promise<string> {
    const { documentId } = await createPublicImageDocument({ scopeId });

    return documentId;
}

describe("getPublicSignedDecisionDownloadUrl", () => {
    describe("success", () => {
        it("returns a download url for a signed opening decision of a published procedure", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure();
            const signedDocumentId = await createSignedFile(procedureId);
            const { decisionId } =
                await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                    procedureId,
                    { status: signedStatus, signedDocumentId, decisionDate },
                );
            const expectedUrlResult =
                await documentService.createPresignedDownloadUrl(
                    signedDocumentId,
                );
            expectSuccessResult(expectedUrlResult);
            signOut();

            // Act
            const result = await getPublicSignedDecisionDownloadUrl({
                kind: SignedDecisionKind.Opening,
                decisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBe(expectedUrlResult.value.url);
        });

        it("returns a download url for a signed amendment decision", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure();
            const signedDocumentId = await createSignedFile(procedureId);
            const { decisionId } =
                await publicProcedureTestingRepository.createAmendmentDecision(
                    procedureId,
                    { status: signedStatus, signedDocumentId, decisionDate },
                );
            signOut();

            // Act
            const result = await getPublicSignedDecisionDownloadUrl({
                kind: SignedDecisionKind.Amendment,
                decisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBeTruthy();
        });

        it("returns a download url for a signed concessionaire selection decision", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure();
            const signedDocumentId = await createSignedFile(procedureId);
            const { decisionId } =
                await publicProcedureTestingRepository.createConcessionaireSelectionDecision(
                    procedureId,
                    { status: signedStatus, signedDocumentId, decisionDate },
                );
            signOut();

            // Act
            const result = await getPublicSignedDecisionDownloadUrl({
                kind: SignedDecisionKind.ConcessionaireSelection,
                decisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBeTruthy();
        });

        it("returns a download url for a signed termination decision of a terminated procedure", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure();
            const signedDocumentId = await createSignedFile(procedureId);
            const { decisionId } =
                await publicProcedureTestingRepository.createSignedTerminationDecision(
                    procedureId,
                    decisionDate,
                    signedDocumentId,
                );
            signOut();

            // Act
            const result = await getPublicSignedDecisionDownloadUrl({
                kind: SignedDecisionKind.Termination,
                decisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBeTruthy();
        });
    });

    describe("failure", () => {
        it("returns a not-found result for an unsigned decision", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure();
            const signedDocumentId = await createSignedFile(procedureId);
            const { decisionId } =
                await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                    procedureId,
                    { status: draftStatus, signedDocumentId, decisionDate },
                );
            signOut();

            // Act
            const result = await getPublicSignedDecisionDownloadUrl({
                kind: SignedDecisionKind.Opening,
                decisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found result for a signed decision that carries no signed document", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure();
            const { decisionId } =
                await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                    procedureId,
                    {
                        status: signedStatus,
                        signedDocumentId: null,
                        decisionDate,
                    },
                );
            signOut();

            // Act
            const result = await getPublicSignedDecisionDownloadUrl({
                kind: SignedDecisionKind.Opening,
                decisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found result for a signed decision of a draft procedure", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("SignedDecision Draft Org"),
                concedentName: uniqueName("SignedDecision Draft Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("SignedDecision Draft Concession"),
            });
            const signedDocumentId = await createSignedFile(procedureId);
            const { decisionId } =
                await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                    procedureId,
                    { status: signedStatus, signedDocumentId, decisionDate },
                );
            signOut();

            // Act
            const result = await getPublicSignedDecisionDownloadUrl({
                kind: SignedDecisionKind.Opening,
                decisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found result for a signed decision of an amendment working copy", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("SignedDecision Amendment Org"),
                concedentName: uniqueName("SignedDecision Amendment Concedent"),
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName(
                    "SignedDecision Amendment Concession",
                ),
                publicationNumber: uniqueName("121"),
                publishedAt: decisionDate,
            });
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);
            const signedDocumentId = await createSignedFile(procedureId);
            const { decisionId } =
                await publicProcedureTestingRepository.createAmendmentDecision(
                    amendmentResult.value.amendmentId,
                    { status: signedStatus, signedDocumentId, decisionDate },
                );
            signOut();

            // Act
            const result = await getPublicSignedDecisionDownloadUrl({
                kind: SignedDecisionKind.Amendment,
                decisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found result for a decision id that does not exist", async () => {
            // Arrange
            signOut();

            // Act
            const result = await getPublicSignedDecisionDownloadUrl({
                kind: SignedDecisionKind.Opening,
                decisionId: createUuid(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found result for a signed document id no document answers to", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure();
            const { decisionId } =
                await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                    procedureId,
                    {
                        status: signedStatus,
                        // The column carries no foreign key, so a dangling id is
                        // possible and must degrade to a miss, not an error.
                        signedDocumentId: createUuid(),
                        decisionDate,
                    },
                );
            signOut();

            // Act
            const result = await getPublicSignedDecisionDownloadUrl({
                kind: SignedDecisionKind.Opening,
                decisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
