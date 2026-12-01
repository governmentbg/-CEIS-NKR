import { describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { generateOpeningDecisionDocumentAction } from "../../application/generate-opening-decision-document/generate-opening-decision-document.action";
import { getOpeningDecisionDocumentArchiveDownload } from "../../application/get-opening-decision-document-archive/get-opening-decision-document-archive-download";
import { updateOpeningDecisionInitialDataAction } from "../../application/update-opening-decision-initial-data/update-opening-decision-initial-data.action";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { openingDecisionTestingRepository } from "./opening-decision-testing-repository";

const previewFileNamePrefix = "Преглед - ";

async function createReadyOpeningDecision(options: {
    readonly withPublication: boolean;
}): Promise<{
    readonly openingDecisionId: string;
    readonly procedureId: string;
}> {
    const concedent = await createConcedent({
        organizationName: uniqueName("OpeningSnapshot Municipality"),
        concedentName: uniqueName("OpeningSnapshot Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    const procedureResult = await createProcedureAction({
        concessionName: uniqueName("OpeningSnapshot Concession"),
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(procedureResult);
    const { procedureId } = procedureResult.value;

    const openingDecision =
        await openingDecisionTestingRepository.findByProcedureId(procedureId);
    if (!openingDecision) {
        throw new Error("Expected an opening decision to be created.");
    }

    const updateResult = await updateOpeningDecisionInitialDataAction({
        openingDecisionId: openingDecision.id,
        announcementType: OpeningDecisionAnnouncementType.National,
        additionalLegalBasis: "Допълнително правно основание",
        hasEntryConditions: false,
        entryConditions: [],
    });
    expectSuccessResult(updateResult);

    if (options.withPublication) {
        const publicationResult = await createProcedurePublicationAction({
            procedureId,
        });
        expectSuccessResult(publicationResult);
    }

    return { openingDecisionId: openingDecision.id, procedureId };
}

describe("generateOpeningDecisionDocumentAction publication snapshot", () => {
    describe("success", () => {
        it("stores the notice as it stands beside the generated version", async () => {
            // Arrange
            const { openingDecisionId } = await createReadyOpeningDecision({
                withPublication: true,
            });

            // Act
            const result = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.CouncilApproval,
            });

            // Assert
            expectSuccessResult(result);
            const documents =
                await openingDecisionTestingRepository.findDocumentsByOpeningDecisionId(
                    openingDecisionId,
                );
            const generated = documents.find(
                (document) =>
                    document.id === result.value.openingDecisionDocumentId,
            );
            expect(generated?.publicationDocumentId).not.toBeNull();
        });
    });

    describe("failure", () => {
        it("refuses to generate a version when the procedure has no publication", async () => {
            // Arrange
            const { openingDecisionId } = await createReadyOpeningDecision({
                withPublication: false,
            });

            // Act
            const result = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.CouncilApproval,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.decisionRequiresPublication,
            );
            const documents =
                await openingDecisionTestingRepository.findDocumentsByOpeningDecisionId(
                    openingDecisionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("leaves no version and no orphaned document when storing the snapshot fails", async () => {
            // Arrange
            const { openingDecisionId } = await createReadyOpeningDecision({
                withPublication: true,
            });
            const documentsBefore =
                await documentService.findIdsByScopeId(openingDecisionId);
            const storageFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.core.documents.invalid,
            });
            // The decision document is uploaded first and the snapshot second,
            // so failing the second upload is what leaves the first one to be
            // compensated.
            const createGeneratedDocument =
                documentService.createGeneratedDocument.bind(documentService);
            const createSpy = vi
                .spyOn(documentService, "createGeneratedDocument")
                .mockImplementationOnce(createGeneratedDocument)
                .mockResolvedValueOnce(storageFailure);

            try {
                // Act
                const result = await generateOpeningDecisionDocumentAction({
                    openingDecisionId,
                    type: OpeningDecisionDocumentType.CouncilApproval,
                });

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                const documents =
                    await openingDecisionTestingRepository.findDocumentsByOpeningDecisionId(
                        openingDecisionId,
                    );
                expect(documents).toHaveLength(0);
                const documentsAfter =
                    await documentService.findIdsByScopeId(openingDecisionId);
                expect(documentsAfter).toEqual(documentsBefore);
            } finally {
                createSpy.mockRestore();
            }
        });
    });
});

describe("getOpeningDecisionDocumentArchiveDownload", () => {
    describe("success", () => {
        it("marks a rendered snapshot as a preview beside the decision", async () => {
            // Arrange
            const { openingDecisionId } = await createReadyOpeningDecision({
                withPublication: true,
            });
            const generateResult = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.CouncilApproval,
            });
            expectSuccessResult(generateResult);

            // Act
            const archiveResult =
                await getOpeningDecisionDocumentArchiveDownload(
                    generateResult.value.openingDecisionDocumentId,
                );

            // Assert
            expectSuccessResult(archiveResult);
            expect(archiveResult.value.entries).toHaveLength(2);
            expect(archiveResult.value.entries[1]).toMatchObject({
                relativePath: expect.stringContaining(previewFileNamePrefix),
            });
        });

        it("answers a version with no snapshot with a single-entry archive", async () => {
            // Arrange
            const { openingDecisionId } = await createReadyOpeningDecision({
                withPublication: true,
            });
            const generateResult = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: OpeningDecisionDocumentType.CouncilApproval,
            });
            expectSuccessResult(generateResult);
            // Generation now refuses a procedure with no publication, so the only
            // versions without a snapshot are the ones written before that rule.
            await openingDecisionTestingRepository.clearDocumentPublicationSnapshot(
                generateResult.value.openingDecisionDocumentId,
            );

            // Act
            const archiveResult =
                await getOpeningDecisionDocumentArchiveDownload(
                    generateResult.value.openingDecisionDocumentId,
                );

            // Assert
            expectSuccessResult(archiveResult);
            expect(archiveResult.value.entries).toHaveLength(1);
            expect(archiveResult.value.fileName).toMatch(/\.zip$/);
        });
    });
});
