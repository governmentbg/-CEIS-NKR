import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { getSignedTerminationDecisionDownloadUrlAction } from "../../application/get-signed-termination-decision-download-url/get-signed-termination-decision-download-url.action";
import { signTerminationDecisionAction } from "../../application/sign-termination-decision/sign-termination-decision.action";
import { signedTerminationDecisionMaxSizeBytes } from "../../domain/signed-termination-decision-document";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import {
    createLiveProcedureWithTerminationDecision,
    reachApproved,
    reachReadyForApproval,
    reachReadyForSign,
    TERMINATION_DECISION_DATE,
    TERMINATION_DECISION_NUMBER,
    uploadSignedTerminationDocument,
} from "./termination-decision-initial-data-factory";
import { terminationDecisionTestingRepository } from "./termination-decision-testing-repository";

async function createDecision(label: string): Promise<string> {
    const { terminationDecisionId } =
        await createLiveProcedureWithTerminationDecision({
            organizationName: uniqueName(`SignTD ${label} Muni`),
            concedentName: uniqueName(`SignTD ${label} Concedent`),
            concessionName: uniqueName(`SignTD ${label} Concession`),
        });

    return terminationDecisionId;
}

describe("signTerminationDecisionAction", { timeout: 120_000 }, () => {
    describe("success", () => {
        it("attaches the signed document, records the decision details, and moves the decision to SIGNED", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Success");
            await reachReadyForSign(terminationDecisionId);
            const signedDocumentId = await uploadSignedTerminationDocument({
                scopeId: terminationDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signTerminationDecisionAction({
                terminationDecisionId,
                signedDocumentId,
                decisionNumber: TERMINATION_DECISION_NUMBER,
                decisionDate: TERMINATION_DECISION_DATE,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(TerminationDecisionStatus.Signed);
            expect(persisted?.signedTerminationDecisionDocumentId).toBe(
                signedDocumentId,
            );
            expect(persisted?.decisionNumber).toBe(TERMINATION_DECISION_NUMBER);
            expect(persisted?.decisionDate).toEqual(TERMINATION_DECISION_DATE);
        });

        it("returns a download url for the signed document", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Download");
            await reachReadyForSign(terminationDecisionId);
            const signedDocumentId = await uploadSignedTerminationDocument({
                scopeId: terminationDecisionId,
                contentType: "application/pdf",
            });
            const signResult = await signTerminationDecisionAction({
                terminationDecisionId,
                signedDocumentId,
                decisionNumber: TERMINATION_DECISION_NUMBER,
                decisionDate: TERMINATION_DECISION_DATE,
            });
            expectSuccessResult(signResult);

            // Act
            const result = await getSignedTerminationDecisionDownloadUrlAction({
                terminationDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url.length).toBeGreaterThan(0);
        });
    });

    describe("failure", () => {
        it("rejects signing a decision that is not approved", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("NotApproved");
            await reachReadyForApproval(terminationDecisionId);
            const signedDocumentId = await uploadSignedTerminationDocument({
                scopeId: terminationDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signTerminationDecisionAction({
                terminationDecisionId,
                signedDocumentId,
                decisionNumber: TERMINATION_DECISION_NUMBER,
                decisionDate: TERMINATION_DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionCannotBeSigned,
            );
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(
                TerminationDecisionStatus.ReadyForApproval,
            );
        });

        it("rejects signing an approved decision whose concedent-signature document has not been generated", async () => {
            // Arrange
            const terminationDecisionId =
                await createDecision("NoSignatureDoc");
            await reachApproved(terminationDecisionId);
            const signedDocumentId = await uploadSignedTerminationDocument({
                scopeId: terminationDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signTerminationDecisionAction({
                terminationDecisionId,
                signedDocumentId,
                decisionNumber: TERMINATION_DECISION_NUMBER,
                decisionDate: TERMINATION_DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionCannotBeSigned,
            );
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(TerminationDecisionStatus.Approved);
            expect(persisted?.signedTerminationDecisionDocumentId).toBeNull();
        });

        it("rejects a signed document that is not a pdf, doc, or docx", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("BadType");
            await reachReadyForSign(terminationDecisionId);
            const signedDocumentId = await uploadSignedTerminationDocument({
                scopeId: terminationDecisionId,
                contentType: "image/png",
            });

            // Act
            const result = await signTerminationDecisionAction({
                terminationDecisionId,
                signedDocumentId,
                decisionNumber: TERMINATION_DECISION_NUMBER,
                decisionDate: TERMINATION_DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.signedDecisionFileInvalidType,
            );
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(
                TerminationDecisionStatus.ReadyForSign,
            );
        });

        it("rejects a signed document larger than the 20 MB limit", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("TooLarge");
            await reachReadyForSign(terminationDecisionId);
            const signedDocumentId = await uploadSignedTerminationDocument({
                scopeId: terminationDecisionId,
                contentType: "application/pdf",
                sizeBytes: signedTerminationDecisionMaxSizeBytes + 1,
            });

            // Act
            const result = await signTerminationDecisionAction({
                terminationDecisionId,
                signedDocumentId,
                decisionNumber: TERMINATION_DECISION_NUMBER,
                decisionDate: TERMINATION_DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.signedDecisionFileTooLarge,
            );
        });

        it("rejects a signed decision dated in the future", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("FutureDate");
            await reachReadyForSign(terminationDecisionId);
            const signedDocumentId = await uploadSignedTerminationDocument({
                scopeId: terminationDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signTerminationDecisionAction({
                terminationDecisionId,
                signedDocumentId,
                decisionNumber: TERMINATION_DECISION_NUMBER,
                decisionDate: new Date("2999-01-01"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.decisionDateMustNotBeInFuture,
            );
        });

        it("rejects an unscoped signed document", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("WrongScope");
            await reachReadyForSign(terminationDecisionId);
            const signedDocumentId = await uploadSignedTerminationDocument({
                scopeId: null,
                contentType: "application/pdf",
            });

            // Act
            const result = await signTerminationDecisionAction({
                terminationDecisionId,
                signedDocumentId,
                decisionNumber: TERMINATION_DECISION_NUMBER,
                decisionDate: TERMINATION_DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.core.documents.invalid,
            );
        });
    });
});
