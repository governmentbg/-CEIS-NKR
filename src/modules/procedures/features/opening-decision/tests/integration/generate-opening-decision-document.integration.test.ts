import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { renderNoticeMock } from "@/tests/integration/ted-enotice-client-test-double";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { updateDraftBasicDataAction } from "../../../procedure/application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ServicesSubType } from "../../../procedure/domain/services-sub-type";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { generateOpeningDecisionDocumentAction } from "../../application/generate-opening-decision-document/generate-opening-decision-document.action";
import { getOpeningDecisionDocumentArchiveDownload } from "../../application/get-opening-decision-document-archive/get-opening-decision-document-archive-download";
import { updateOpeningDecisionApprovalActDataAction } from "../../application/update-opening-decision-approval-act-data/update-opening-decision-approval-act-data.action";
import { updateOpeningDecisionInitialDataAction } from "../../application/update-opening-decision-initial-data/update-opening-decision-initial-data.action";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionDocumentStatus } from "../../domain/opening-decision-document-status";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { OpeningDecisionStatus } from "../../domain/opening-decision-status";
import { openingDecisionTestingRepository } from "./opening-decision-testing-repository";

async function createDraftOpeningDecision(options: {
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concessionName: string;
    readonly concedentType?: ConcedentType;
    readonly isAboveEuropeanThreshold?: boolean;
}): Promise<string> {
    const concedent = await createConcedent({
        organizationName: options.organizationName,
        concedentName: options.concedentName,
        concedentType: options.concedentType,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);
    const isAboveEuropeanThreshold = options.isAboveEuropeanThreshold ?? false;
    const createResult = await createProcedureAction({
        concessionName: options.concessionName,
        isAboveEuropeanThreshold,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);

    // Above the European threshold the subject decides which Official Journal
    // notice the procedure opens on, so a notice is refused until it is answered.
    if (isAboveEuropeanThreshold) {
        renderNoticeMock.mockResolvedValue({
            status: 200,
            contentType: "application/pdf",
            content: Buffer.from("%PDF-1.7 rendered notice"),
        });
        expectSuccessResult(
            await updateDraftBasicDataAction({
                procedureId: createResult.value.procedureId,
                concessionName: options.concessionName,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.Business],
            }),
        );
    }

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

async function reachReadyForApproval(
    openingDecisionId: string,
    announcementType: OpeningDecisionAnnouncementType = OpeningDecisionAnnouncementType.National,
): Promise<void> {
    const result = await updateOpeningDecisionInitialDataAction({
        openingDecisionId,
        announcementType,
        additionalLegalBasis: "Допълнително правно основание",
        hasEntryConditions: true,
        entryConditions: [
            { conditionText: "Осигуряване на финансиране", term: "60 дни" },
        ],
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

// Each case drives several Server Actions (concedent + procedure setup, then
// one or two PDF generations) against the shared serial integration database,
// so the default 5s per-test budget is raised for the whole suite.
describe("generateOpeningDecisionDocumentAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("generates a preliminary-control document without changing the decision status", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "OpeningDoc Preliminary Municipality",
                concedentName: "OpeningDoc Preliminary Concedent",
                concessionName: "OpeningDoc Preliminary Concession",
                isAboveEuropeanThreshold: true,
            });
            await reachReadyForApproval(
                openingDecisionId,
                OpeningDecisionAnnouncementType.ConcessionNotice,
            );

            // Act
            const result = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.PreliminaryControl,
            });

            // Assert
            expectSuccessResult(result);
            const document =
                await openingDecisionTestingRepository.findDocumentById(
                    result.value.documentId,
                );
            expect(document?.contentType).toBe("application/pdf");
            expect(document?.size).toBeGreaterThan(0);
            const persisted =
                await openingDecisionTestingRepository.findById(
                    openingDecisionId,
                );
            expect(persisted?.status).toBe(
                OpeningDecisionStatus.ReadyForApproval,
            );
        });

        it("advances the decision to sent-for-approval when generating the council-approval document", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "OpeningDoc Council Municipality",
                concedentName: "OpeningDoc Council Concedent",
                concessionName: "OpeningDoc Council Concession",
            });
            await reachReadyForApproval(openingDecisionId);

            // Act
            const result = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.CouncilApproval,
            });

            // Assert
            expectSuccessResult(result);
            const document =
                await openingDecisionTestingRepository.findDocumentById(
                    result.value.documentId,
                );
            expect(document?.name).toBe(
                "Решение за откриване — За одобрение от Общинския съвет.pdf",
            );
            const persisted =
                await openingDecisionTestingRepository.findById(
                    openingDecisionId,
                );
            expect(persisted?.status).toBe(
                OpeningDecisionStatus.SentForApproval,
            );
        });

        it("names the council-approval document after the Council of Ministers for a state concedent", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "OpeningDoc StateCouncil Ministry",
                concedentName: "OpeningDoc StateCouncil Concedent",
                concessionName: "OpeningDoc StateCouncil Concession",
                concedentType: ConcedentType.State,
            });
            await reachReadyForApproval(openingDecisionId);

            // Act
            const result = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.CouncilApproval,
            });

            // Assert
            expectSuccessResult(result);
            const document =
                await openingDecisionTestingRepository.findDocumentById(
                    result.value.documentId,
                );
            expect(document?.name).toBe(
                "Решение за откриване — За одобрение от Министерския съвет.pdf",
            );
        });

        it("archives the previous active document of the same type on regeneration", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "OpeningDoc Regenerate Municipality",
                concedentName: "OpeningDoc Regenerate Concedent",
                concessionName: "OpeningDoc Regenerate Concession",
                isAboveEuropeanThreshold: true,
            });
            await reachReadyForApproval(
                openingDecisionId,
                OpeningDecisionAnnouncementType.ConcessionNotice,
            );
            const first = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.PreliminaryControl,
            });
            expectSuccessResult(first);

            // Act
            const second = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.PreliminaryControl,
            });

            // Assert
            expectSuccessResult(second);
            const documents =
                await openingDecisionTestingRepository.findDocumentsByOpeningDecisionId(
                    openingDecisionId,
                );
            const preliminary = documents.filter(
                (document) =>
                    document.type ===
                    OpeningDecisionDocumentType.PreliminaryControl,
            );
            const active = preliminary.filter(
                (document) =>
                    document.status === OpeningDecisionDocumentStatus.Active,
            );
            const archived = preliminary.filter(
                (document) =>
                    document.status === OpeningDecisionDocumentStatus.Archived,
            );
            expect(preliminary).toHaveLength(2);
            expect(active).toHaveLength(1);
            expect(archived).toHaveLength(1);
            expect(active[0]?.id).toBe(second.value.openingDecisionDocumentId);
        });

        it("returns a presigned download url for a generated document", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "OpeningDoc Download Municipality",
                concedentName: "OpeningDoc Download Concedent",
                concessionName: "OpeningDoc Download Concession",
                isAboveEuropeanThreshold: true,
            });
            await reachReadyForApproval(
                openingDecisionId,
                OpeningDecisionAnnouncementType.ConcessionNotice,
            );
            const generateResult = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.PreliminaryControl,
            });
            expectSuccessResult(generateResult);

            // Act
            const downloadResult =
                await getOpeningDecisionDocumentArchiveDownload(
                    generateResult.value.openingDecisionDocumentId,
                );

            // Assert
            expectSuccessResult(downloadResult);
            expect(downloadResult.value.fileName).toBe(
                "Решение за откриване — За предварителен контрол.zip",
            );
            expect(downloadResult.value.entries.length).toBeGreaterThan(0);
        });

        it("generates the concedent-signature document once the decision is approved", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "OpeningDoc Signature Municipality",
                concedentName: "OpeningDoc Signature Concedent",
                concessionName: "OpeningDoc Signature Concession",
            });
            await reachApproved(openingDecisionId);

            // Act
            const result = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.ConcedentSignature,
            });

            // Assert
            expectSuccessResult(result);
            const documents =
                await openingDecisionTestingRepository.findDocumentsByOpeningDecisionId(
                    openingDecisionId,
                );
            const signature = documents.filter(
                (document) =>
                    document.type ===
                    OpeningDecisionDocumentType.ConcedentSignature,
            );
            expect(signature).toHaveLength(1);
            expect(signature[0]?.status).toBe(
                OpeningDecisionDocumentStatus.Active,
            );
        });
    });

    describe("failure", () => {
        it("rejects generating the preliminary-control document for a procedure below the threshold", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "OpeningDoc BelowThreshold Municipality",
                concedentName: "OpeningDoc BelowThreshold Concedent",
                concessionName: "OpeningDoc BelowThreshold Concession",
            });
            await reachReadyForApproval(openingDecisionId);

            // Act
            const result = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.PreliminaryControl,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .preliminaryControlNotAllowedBelowThreshold,
            );
            const documents =
                await openingDecisionTestingRepository.findDocumentsByOpeningDecisionId(
                    openingDecisionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("rejects generating any document before the first section is completed", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "OpeningDoc Draft Municipality",
                concedentName: "OpeningDoc Draft Concedent",
                concessionName: "OpeningDoc Draft Concession",
            });

            // Act
            const result = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.CouncilApproval,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionNotReadyForApproval,
            );
            const documents =
                await openingDecisionTestingRepository.findDocumentsByOpeningDecisionId(
                    openingDecisionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("rejects generating the concedent-signature document before approval", async () => {
            // Arrange
            const openingDecisionId = await createDraftOpeningDecision({
                organizationName: "OpeningDoc SignatureEarly Municipality",
                concedentName: "OpeningDoc SignatureEarly Concedent",
                concessionName: "OpeningDoc SignatureEarly Concession",
            });
            await reachReadyForApproval(openingDecisionId);

            // Act
            const result = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.ConcedentSignature,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionNotApproved,
            );
        });
    });
});
