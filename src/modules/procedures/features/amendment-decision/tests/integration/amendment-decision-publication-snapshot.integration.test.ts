import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { generateAmendmentDecisionDocumentAction } from "../../application/generate-amendment-decision-document/generate-amendment-decision-document.action";
import { getAmendmentDecisionDocumentArchiveDownload } from "../../application/get-amendment-decision-document-archive/get-amendment-decision-document-archive-download";
import { getSignedAmendmentDecisionArchiveDownload } from "../../application/get-signed-amendment-decision-archive/get-signed-amendment-decision-archive-download";
import { signAmendmentDecisionAction } from "../../application/sign-amendment-decision/sign-amendment-decision.action";
import {
    createDraftAmendmentDecision,
    reachReadyForDownload,
    reachReadyForSign,
} from "./amendment-decision-initial-data-factory";
import { amendmentDecisionTestingRepository } from "./amendment-decision-testing-repository";

const correctionNoticeFileName = "Обявление за поправка.pdf";

describe("generateAmendmentDecisionDocumentAction publication snapshot", {
    timeout: 60_000,
}, () => {
    describe("success", () => {
        it("renders the amendment's correction notice into the version below the threshold", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "AmendSnapshot CorrectionNotice",
            });
            await reachReadyForDownload(amendmentDecisionId, {
                hasDocumentationChanges: true,
                documentationChanges: [
                    {
                        documentSectionReference: "Раздел II, т. 3, стр. 5",
                        oldText: "30 дни",
                        newText: "45 дни",
                    },
                ],
            });

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            const documents =
                await amendmentDecisionTestingRepository.findDocumentsByAmendmentDecisionId(
                    amendmentDecisionId,
                );
            const generated = documents.find(
                (document) =>
                    document.id === result.value.amendmentDecisionDocumentId,
            );
            if (!generated?.publicationDocumentId) {
                throw new Error("Expected the version to carry a publication.");
            }
            const publication =
                await amendmentDecisionTestingRepository.findDocumentById(
                    generated.publicationDocumentId,
                );
            expect(publication?.name).toBe(correctionNoticeFileName);
            expect(publication?.scopeId).toBe(amendmentDecisionId);
        });
    });

    describe("failure", () => {
        it("refuses to generate a version when the amendment has no publication", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "AmendSnapshot None",
                withOriginalPublication: false,
            });
            await reachReadyForDownload(amendmentDecisionId);

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.decisionRequiresPublication,
            );
            const documents =
                await amendmentDecisionTestingRepository.findDocumentsByAmendmentDecisionId(
                    amendmentDecisionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("refuses to generate a version below the threshold before the amendment has its corrigendum", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "AmendSnapshot NoCorrigendum",
                withCorrigendum: false,
            });
            await reachReadyForDownload(amendmentDecisionId);

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.decisionRequiresPublication,
            );
        });
    });
});

describe("getAmendmentDecisionDocumentArchiveDownload", {
    timeout: 60_000,
}, () => {
    describe("success", () => {
        it("carries the correction notice, marked as a preview, in place of the opening notice", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "AmendArchive CorrectionNotice",
            });
            await reachReadyForDownload(amendmentDecisionId);
            const generateResult =
                await generateAmendmentDecisionDocumentAction({
                    amendmentDecisionId,
                });
            expectSuccessResult(generateResult);

            // Act
            const archiveResult =
                await getAmendmentDecisionDocumentArchiveDownload(
                    generateResult.value.amendmentDecisionDocumentId,
                );

            // Assert
            expectSuccessResult(archiveResult);
            expect(archiveResult.value.entries).toHaveLength(2);
            expect(archiveResult.value.entries[1]).toMatchObject({
                relativePath: `Преглед - ${correctionNoticeFileName}`,
            });
        });
    });
});

describe("getSignedAmendmentDecisionArchiveDownload", {
    timeout: 60_000,
}, () => {
    describe("success", () => {
        it("pairs the signed decision with the snapshot of the version it was signed from", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "AmendSigned Archive",
            });
            await reachReadyForSign(amendmentDecisionId);
            const [generated] =
                await amendmentDecisionTestingRepository.findDocumentsByAmendmentDecisionId(
                    amendmentDecisionId,
                );
            const signedDocumentResult =
                await documentService.createGeneratedDocument({
                    body: Buffer.from("signed amendment decision"),
                    name: "signed-amendment-decision.pdf",
                    contentType: "application/pdf",
                    scopeId: amendmentDecisionId,
                });
            expectSuccessResult(signedDocumentResult);
            const signResult = await signAmendmentDecisionAction({
                amendmentDecisionId,
                signedDocumentId: signedDocumentResult.value.documentId,
                decisionNumber: "AD-77/2026",
                decisionDate: new Date("2026-07-01T09:00:00.000Z"),
            });
            expectSuccessResult(signResult);

            // Act
            const archiveResult =
                await getSignedAmendmentDecisionArchiveDownload(
                    amendmentDecisionId,
                );

            // Assert
            expectSuccessResult(archiveResult);
            expect(archiveResult.value.entries).toHaveLength(2);
            expect(archiveResult.value.entries[1]).toMatchObject({
                documentId: generated?.publicationDocumentId,
                relativePath: `Преглед - ${correctionNoticeFileName}`,
            });
        });
    });
});
