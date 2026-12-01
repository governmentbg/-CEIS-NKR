import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { addConcedentEmployee } from "@/tests/integration/shared-initial-data-factory";
import { uniqueEmail } from "@/tests/integration/unique-fixture-data";

import { signAmendmentDecisionUseCase } from "../../application/sign-amendment-decision/sign-amendment-decision";
import { signAmendmentDecisionAction } from "../../application/sign-amendment-decision/sign-amendment-decision.action";
import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";
import { signedAmendmentDecisionMaxSizeBytes } from "../../domain/signed-amendment-decision-document";
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";
import {
    createDraftAmendmentDecision,
    reachReadyForDownload,
    reachReadyForSign,
} from "./amendment-decision-initial-data-factory";
import { amendmentDecisionTestingRepository } from "./amendment-decision-testing-repository";

async function uploadSignedDocument(options: {
    readonly scopeId: string | null;
    readonly contentType: string;
    readonly sizeBytes?: number;
}): Promise<string> {
    const body =
        options.sizeBytes == null
            ? Buffer.from("signed amendment decision content")
            : Buffer.alloc(options.sizeBytes);
    const result = await documentService.createGeneratedDocument({
        body,
        name: "signed-amendment-decision.pdf",
        contentType: options.contentType,
        scopeId: options.scopeId,
    });
    expectSuccessResult(result);
    return result.value.documentId;
}

const DECISION_NUMBER = "AD-42/2026";
const DECISION_DATE = new Date("2026-07-01T09:00:00.000Z");

describe("signAmendmentDecisionAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("attaches the signed document, records the decision details, and moves the decision from ready-for-sign to signed", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "SignAD Success",
            });
            await reachReadyForSign(amendmentDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: amendmentDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signAmendmentDecisionAction({
                amendmentDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(AmendmentDecisionStatus.Signed);
            expect(persisted?.signedAmendmentDecisionDocumentId).toBe(
                signedDocumentId,
            );
            expect(persisted?.decisionNumber).toBe(DECISION_NUMBER);
            expect(persisted?.decisionDate).toEqual(DECISION_DATE);
        });

        it("accepts a docx signed document", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "SignAD Docx",
            });
            await reachReadyForSign(amendmentDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: amendmentDecisionId,
                contentType:
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            });

            // Act
            const result = await signAmendmentDecisionAction({
                amendmentDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(AmendmentDecisionStatus.Signed);
        });
    });

    describe("failure", () => {
        it("rejects signing a decision that is still in draft", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "SignAD Draft",
            });
            const signedDocumentId = await uploadSignedDocument({
                scopeId: amendmentDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signAmendmentDecisionAction({
                amendmentDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionCannotBeSigned,
            );
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(AmendmentDecisionStatus.Draft);
        });

        it("rejects signing a decision whose document has not been generated", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "SignAD NoDocument",
            });
            await reachReadyForDownload(amendmentDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: amendmentDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signAmendmentDecisionAction({
                amendmentDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionCannotBeSigned,
            );
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(
                AmendmentDecisionStatus.ReadyForDownload,
            );
            expect(persisted?.signedAmendmentDecisionDocumentId).toBeNull();
        });

        it("rejects a signed document scoped to a different amendment decision", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "SignAD WrongScope",
            });
            await reachReadyForSign(amendmentDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: null,
                contentType: "application/pdf",
            });

            // Act
            const result = await signAmendmentDecisionAction({
                amendmentDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.core.documents.invalid,
            );
        });

        it("rejects a signed document that is not a pdf, doc, or docx", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "SignAD BadType",
            });
            await reachReadyForSign(amendmentDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: amendmentDecisionId,
                contentType: "image/png",
            });

            // Act
            const result = await signAmendmentDecisionAction({
                amendmentDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.signedDecisionFileInvalidType,
            );
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(
                AmendmentDecisionStatus.ReadyForSign,
            );
        });

        it("rejects a signed document larger than the 20 MB limit and leaves the decision unchanged", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "SignAD TooLarge",
            });
            await reachReadyForSign(amendmentDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: amendmentDecisionId,
                contentType: "application/pdf",
                sizeBytes: signedAmendmentDecisionMaxSizeBytes + 1,
            });

            // Act
            const result = await signAmendmentDecisionAction({
                amendmentDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.signedDecisionFileTooLarge,
            );
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(
                AmendmentDecisionStatus.ReadyForSign,
            );
        });

        it("rejects a signed decision dated in the future", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "SignAD FutureDate",
            });
            await reachReadyForSign(amendmentDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: amendmentDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signAmendmentDecisionAction({
                amendmentDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: new Date("2999-01-01"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.decisionDateMustNotBeInFuture,
            );
        });

        it("rejects a decision that changed after it was read for signing", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "SignAD Concurrent",
            });
            await reachReadyForSign(amendmentDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: amendmentDecisionId,
                contentType: "application/pdf",
            });
            const staleAmendmentDecision =
                await amendmentDecisionRepository.findById(amendmentDecisionId);
            if (!staleAmendmentDecision) {
                throw new Error("Expected the amendment decision to exist.");
            }
            await amendmentDecisionTestingRepository.advanceConcurrencyToken(
                amendmentDecisionId,
            );

            // Act
            const result = await signAmendmentDecisionUseCase(
                staleAmendmentDecision,
                {
                    amendmentDecisionId,
                    signedDocumentId,
                    decisionNumber: DECISION_NUMBER,
                    decisionDate: DECISION_DATE,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionCannotBeSigned,
            );
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(
                AmendmentDecisionStatus.ReadyForSign,
            );
        });

        it("forbids a caller lacking the procedures.manage permission and leaves the decision unchanged", async () => {
            // Arrange
            const { organizationId, employeeUserId, amendmentDecisionId } =
                await createDraftAmendmentDecision({
                    namePrefix: "SignAD NoPermission",
                });
            await reachReadyForSign(amendmentDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: amendmentDecisionId,
                contentType: "application/pdf",
            });
            await addConcedentEmployee({
                organizationId,
                inviterUserId: employeeUserId,
                email: uniqueEmail("sign-ad-nopermission-clerk"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsEmployee: true,
            });

            // Act & Assert
            await expect(
                signAmendmentDecisionAction({
                    amendmentDecisionId,
                    signedDocumentId,
                    decisionNumber: DECISION_NUMBER,
                    decisionDate: DECISION_DATE,
                }),
            ).rejects.toThrow();
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(
                AmendmentDecisionStatus.ReadyForSign,
            );
        });
    });
});
