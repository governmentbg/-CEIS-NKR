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

import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { generateConcessionaireSelectionDecisionDocumentAction } from "../../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document.action";
import { getSignedConcessionaireSelectionDecisionDownloadUrlAction } from "../../application/get-signed-concessionaire-selection-decision-download-url/get-signed-concessionaire-selection-decision-download-url.action";
import { signConcessionaireSelectionDecisionUseCase } from "../../application/sign-concessionaire-selection-decision/sign-concessionaire-selection-decision";
import { signConcessionaireSelectionDecisionAction } from "../../application/sign-concessionaire-selection-decision/sign-concessionaire-selection-decision.action";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";
import { signedConcessionaireSelectionDecisionMaxSizeBytes } from "../../domain/signed-concessionaire-selection-decision-document";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";
import {
    createDraftConcessionaireSelectionDecision,
    reachReadyForDownload,
} from "./concessionaire-selection-decision-initial-data-factory";
import { concessionaireSelectionDecisionTestingRepository } from "./concessionaire-selection-decision-testing-repository";

async function uploadSignedDocument(options: {
    readonly scopeId: string | null;
    readonly contentType: string;
    readonly sizeBytes?: number;
}): Promise<string> {
    const body =
        options.sizeBytes == null
            ? Buffer.from("signed concessionaire selection decision content")
            : Buffer.alloc(options.sizeBytes);
    const result = await documentService.createGeneratedDocument({
        body,
        name: "signed-concessionaire-selection-decision.pdf",
        contentType: options.contentType,
        scopeId: options.scopeId,
    });
    expectSuccessResult(result);
    return result.value.documentId;
}

async function reachReadyForSign(
    concessionaireSelectionDecisionId: string,
): Promise<void> {
    await reachReadyForDownload(concessionaireSelectionDecisionId);
    const result = await generateConcessionaireSelectionDecisionDocumentAction({
        concessionaireSelectionDecisionId,
    });
    expectSuccessResult(result);
}

const DECISION_NUMBER = "CSD-42/2026";
const DECISION_DATE = new Date("2026-07-01T09:00:00.000Z");

describe("signConcessionaireSelectionDecisionAction", {
    timeout: 120_000,
}, () => {
    describe("success", () => {
        it("attaches the signed document, records the decision details, and moves the decision to signed", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "SignCSD Success",
                });
            await reachReadyForSign(concessionaireSelectionDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: concessionaireSelectionDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.Signed,
            );
            expect(persisted?.signedDocumentId).toBe(signedDocumentId);
            expect(persisted?.decisionNumber).toBe(DECISION_NUMBER);
            expect(persisted?.decisionDate).toEqual(DECISION_DATE);
        });

        it("returns a download url for the signed document", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "SignCSD DownloadSigned",
                });
            await reachReadyForSign(concessionaireSelectionDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: concessionaireSelectionDecisionId,
                contentType: "application/pdf",
            });
            const signResult = await signConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });
            expectSuccessResult(signResult);

            // Act
            const result =
                await getSignedConcessionaireSelectionDecisionDownloadUrlAction(
                    { concessionaireSelectionDecisionId },
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toContain("http");
        });
    });

    describe("failure", () => {
        it("rejects signing a decision that has not been generated yet", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "SignCSD NotGenerated",
                });
            await reachReadyForDownload(concessionaireSelectionDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: concessionaireSelectionDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionCannotBeSigned,
            );
        });

        it("rejects a signed document that is not a pdf, doc, or docx", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "SignCSD BadType",
                });
            await reachReadyForSign(concessionaireSelectionDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: concessionaireSelectionDecisionId,
                contentType: "image/png",
            });

            // Act
            const result = await signConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.signedDecisionFileInvalidType,
            );
        });

        it("rejects a signed document larger than the 20 MB limit", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "SignCSD TooLarge",
                });
            await reachReadyForSign(concessionaireSelectionDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: concessionaireSelectionDecisionId,
                contentType: "application/pdf",
                sizeBytes:
                    signedConcessionaireSelectionDecisionMaxSizeBytes + 1,
            });

            // Act
            const result = await signConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.signedDecisionFileTooLarge,
            );
        });

        it("rejects signing after the procedure was terminated", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId, procedureId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "SignCSD Terminated",
                });
            await reachReadyForSign(concessionaireSelectionDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: concessionaireSelectionDecisionId,
                contentType: "application/pdf",
            });
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Terminated,
                null,
            );

            // Act
            const result = await signConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionRequiresOpenProcedure,
            );
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForSign,
            );
        });

        it("rejects a decision that changed after it was read for signing", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "SignCSD Concurrent",
                });
            await reachReadyForSign(concessionaireSelectionDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: concessionaireSelectionDecisionId,
                contentType: "application/pdf",
            });
            const staleDecision =
                await concessionaireSelectionDecisionRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            if (!staleDecision) {
                throw new Error("Expected the decision to exist.");
            }
            await concessionaireSelectionDecisionTestingRepository.advanceConcurrencyToken(
                concessionaireSelectionDecisionId,
            );

            // Act
            const result = await signConcessionaireSelectionDecisionUseCase(
                staleDecision,
                {
                    concessionaireSelectionDecisionId,
                    signedDocumentId,
                    decisionNumber: DECISION_NUMBER,
                    decisionDate: DECISION_DATE,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .concessionaireSelectionDecisionCannotBeSigned,
            );
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForSign,
            );
        });

        it("forbids a caller lacking the procedures.manage permission and leaves the decision unchanged", async () => {
            // Arrange
            const {
                organizationId,
                employeeUserId,
                concessionaireSelectionDecisionId,
            } = await createDraftConcessionaireSelectionDecision({
                namePrefix: "SignCSD NoPermission",
            });
            await reachReadyForSign(concessionaireSelectionDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: concessionaireSelectionDecisionId,
                contentType: "application/pdf",
            });
            await addConcedentEmployee({
                organizationId,
                inviterUserId: employeeUserId,
                email: uniqueEmail("sign-csd-nopermission-clerk"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsEmployee: true,
            });

            // Act & Assert
            await expect(
                signConcessionaireSelectionDecisionAction({
                    concessionaireSelectionDecisionId,
                    signedDocumentId,
                    decisionNumber: DECISION_NUMBER,
                    decisionDate: DECISION_DATE,
                }),
            ).rejects.toThrow();
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForSign,
            );
        });
    });
});
