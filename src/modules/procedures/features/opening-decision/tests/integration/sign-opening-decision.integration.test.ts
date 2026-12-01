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
import {
    addConcedentEmployee,
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { generateOpeningDecisionDocumentAction } from "../../application/generate-opening-decision-document/generate-opening-decision-document.action";
import { signOpeningDecisionAction } from "../../application/sign-opening-decision/sign-opening-decision.action";
import { updateOpeningDecisionApprovalActDataAction } from "../../application/update-opening-decision-approval-act-data/update-opening-decision-approval-act-data.action";
import { updateOpeningDecisionInitialDataAction } from "../../application/update-opening-decision-initial-data/update-opening-decision-initial-data.action";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { OpeningDecisionStatus } from "../../domain/opening-decision-status";
import { openingDecisionTestingRepository } from "./opening-decision-testing-repository";

async function createDraftOpeningDecision(options: {
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concessionName: string;
}): Promise<string> {
    const concedent = await createConcedent({
        organizationName: options.organizationName,
        concedentName: options.concedentName,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);
    const createResult = await createProcedureAction({
        concessionName: options.concessionName,
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);

    // A version is generated together with the notice it describes, so every
    // procedure that generates one has a publication first.
    const publicationResult = await createProcedurePublicationAction({
        procedureId: createResult.value.procedureId,
    });
    expectSuccessResult(publicationResult);

    const openingDecision =
        await openingDecisionTestingRepository.findByProcedureId(
            createResult.value.procedureId,
        );
    if (!openingDecision) {
        throw new Error("Expected an opening decision to be created.");
    }

    return openingDecision.id;
}

async function reachReadyForApproval(openingDecisionId: string): Promise<void> {
    const result = await updateOpeningDecisionInitialDataAction({
        openingDecisionId,
        announcementType: OpeningDecisionAnnouncementType.National,
        additionalLegalBasis: "Допълнително правно основание",
        hasEntryConditions: false,
        entryConditions: [],
    });
    expectSuccessResult(result);
}

async function reachApproved(openingDecisionId: string): Promise<void> {
    await reachReadyForApproval(openingDecisionId);
    const councilApproval = await generateOpeningDecisionDocumentAction({
        openingDecisionId,
        type: OpeningDecisionDocumentType.CouncilApproval,
    });
    expectSuccessResult(councilApproval);
    const approvalActResult = await updateOpeningDecisionApprovalActDataAction({
        openingDecisionId,
        approvalActAuthority: "Общински съвет",
        approvalActNumber: "RA-123/2026",
        approvalActDate: new Date("2026-06-25T12:00:00.000Z"),
        signatoryName: "Иван Петров",
    });
    expectSuccessResult(approvalActResult);
}

async function reachReadyForSign(openingDecisionId: string): Promise<void> {
    await reachApproved(openingDecisionId);
    const concedentSignature = await generateOpeningDecisionDocumentAction({
        openingDecisionId,
        type: OpeningDecisionDocumentType.ConcedentSignature,
    });
    expectSuccessResult(concedentSignature);
}

async function uploadSignedDocument(options: {
    readonly scopeId: string | null;
    readonly contentType: string;
    readonly sizeBytes?: number;
}): Promise<string> {
    const body =
        options.sizeBytes == null
            ? Buffer.from("signed opening decision content")
            : Buffer.alloc(options.sizeBytes);
    const result = await documentService.createGeneratedDocument({
        body,
        name: "signed-opening-decision.pdf",
        contentType: options.contentType,
        scopeId: options.scopeId,
    });
    expectSuccessResult(result);
    return result.value.documentId;
}

const SIGNED_DECISION_MAX_SIZE_BYTES = 20 * 1024 * 1024;
const DECISION_NUMBER = "OD-42/2026";
const DECISION_DATE = new Date("2026-07-01T09:00:00.000Z");

describe("signOpeningDecisionAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("attaches the signed document, records the decision details, and moves the decision to SIGNED", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "SignOD Success Municipality",
                concedentName: "SignOD Success Concedent",
                concessionName: "SignOD Success Concession",
            });
            await reachReadyForSign(openingDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: openingDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signOpeningDecisionAction({
                openingDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await openingDecisionTestingRepository.findById(
                    openingDecisionId,
                );
            expect(persisted?.status).toBe(OpeningDecisionStatus.Signed);
            expect(persisted?.signedOpeningDecisionDocumentId).toBe(
                signedDocumentId,
            );
            expect(persisted?.decisionNumber).toBe(DECISION_NUMBER);
            expect(persisted?.decisionDate).toEqual(DECISION_DATE);
        });

        it("accepts a docx signed document", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "SignOD Docx Municipality",
                concedentName: "SignOD Docx Concedent",
                concessionName: "SignOD Docx Concession",
            });
            await reachReadyForSign(openingDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: openingDecisionId,
                contentType:
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            });

            // Act
            const result = await signOpeningDecisionAction({
                openingDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await openingDecisionTestingRepository.findById(
                    openingDecisionId,
                );
            expect(persisted?.status).toBe(OpeningDecisionStatus.Signed);
        });
    });

    describe("failure", () => {
        it("rejects signing a decision that is not approved", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "SignOD NotApproved Municipality",
                concedentName: "SignOD NotApproved Concedent",
                concessionName: "SignOD NotApproved Concession",
            });
            await reachReadyForApproval(openingDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: openingDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signOpeningDecisionAction({
                openingDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionCannotBeSigned,
            );
            const persisted =
                await openingDecisionTestingRepository.findById(
                    openingDecisionId,
                );
            expect(persisted?.status).toBe(
                OpeningDecisionStatus.ReadyForApproval,
            );
        });

        it("rejects signing an approved decision whose concedent-signature document has not been generated", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "SignOD NoSignatureDoc Municipality",
                concedentName: "SignOD NoSignatureDoc Concedent",
                concessionName: "SignOD NoSignatureDoc Concession",
            });
            await reachApproved(openingDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: openingDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signOpeningDecisionAction({
                openingDecisionId,
                signedDocumentId,
                decisionNumber: DECISION_NUMBER,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionCannotBeSigned,
            );
            const persisted =
                await openingDecisionTestingRepository.findById(
                    openingDecisionId,
                );
            expect(persisted?.status).toBe(OpeningDecisionStatus.Approved);
            expect(persisted?.signedOpeningDecisionDocumentId).toBeNull();
        });

        it("rejects a signed document scoped to a different opening decision", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "SignOD WrongScope Municipality",
                concedentName: "SignOD WrongScope Concedent",
                concessionName: "SignOD WrongScope Concession",
            });
            await reachReadyForSign(openingDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: null,
                contentType: "application/pdf",
            });

            // Act
            const result = await signOpeningDecisionAction({
                openingDecisionId,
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
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "SignOD BadType Municipality",
                concedentName: "SignOD BadType Concedent",
                concessionName: "SignOD BadType Concession",
            });
            await reachReadyForSign(openingDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: openingDecisionId,
                contentType: "image/png",
            });

            // Act
            const result = await signOpeningDecisionAction({
                openingDecisionId,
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
                await openingDecisionTestingRepository.findById(
                    openingDecisionId,
                );
            expect(persisted?.status).toBe(OpeningDecisionStatus.ReadyForSign);
        });

        it("rejects a signed decision dated in the future", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "SignOD FutureDate Municipality",
                concedentName: "SignOD FutureDate Concedent",
                concessionName: "SignOD FutureDate Concession",
            });
            await reachReadyForSign(openingDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: openingDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signOpeningDecisionAction({
                openingDecisionId,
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

        it("forbids a caller lacking the procedures.manage permission and leaves the decision unchanged", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "SignOD NoPermission Municipality",
                concedentName: "SignOD NoPermission Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);
            const createResult = await createProcedureAction({
                concessionName: "SignOD NoPermission Concession",
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createResult);
            const publicationResult = await createProcedurePublicationAction({
                procedureId: createResult.value.procedureId,
            });
            expectSuccessResult(publicationResult);
            const openingDecision =
                await openingDecisionTestingRepository.findByProcedureId(
                    createResult.value.procedureId,
                );
            if (!openingDecision) {
                throw new Error("Expected an opening decision to be created.");
            }
            await reachReadyForSign(openingDecision.id);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: openingDecision.id,
                contentType: "application/pdf",
            });
            await addConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "signod-nopermission-clerk@example.test",
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsEmployee: true,
            });

            // Act & Assert
            await expect(
                signOpeningDecisionAction({
                    openingDecisionId: openingDecision.id,
                    signedDocumentId,
                    decisionNumber: DECISION_NUMBER,
                    decisionDate: DECISION_DATE,
                }),
            ).rejects.toThrow();
            const persisted = await openingDecisionTestingRepository.findById(
                openingDecision.id,
            );
            expect(persisted?.status).toBe(OpeningDecisionStatus.ReadyForSign);
        });

        it("rejects a signed document larger than the 20 MB limit and leaves the decision unchanged", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "SignOD TooLarge Municipality",
                concedentName: "SignOD TooLarge Concedent",
                concessionName: "SignOD TooLarge Concession",
            });
            await reachReadyForSign(openingDecisionId);
            const signedDocumentId = await uploadSignedDocument({
                scopeId: openingDecisionId,
                contentType: "application/pdf",
                sizeBytes: SIGNED_DECISION_MAX_SIZE_BYTES + 1,
            });

            // Act
            const result = await signOpeningDecisionAction({
                openingDecisionId,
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
                await openingDecisionTestingRepository.findById(
                    openingDecisionId,
                );
            expect(persisted?.status).toBe(OpeningDecisionStatus.ReadyForSign);
        });
    });
});
