import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { fillProcedureComplaintAction } from "../../application/fill-procedure-complaint/fill-procedure-complaint.action";
import { getComplaintDocumentDownloadUrlAction } from "../../application/get-complaint-document-download-url/get-complaint-document-download-url.action";
import { complaintDocumentField } from "../../domain/complaint-document";
import { ProcedureComplaintDecisionType } from "../../domain/procedure-complaint-decision-type";
import {
    buildFillProcedureComplaintInput,
    createComplaintPdfDocument,
    createDraftProcedureComplaint,
    createProcedureComplaintWithDecision,
    signInAsOtherConcedentOfficer,
} from "./procedure-complaint-initial-data-factory";

async function createComplaintWithAttachment(namePrefix: string): Promise<{
    readonly procedureComplaintId: string;
    readonly attachedDocumentId: string;
}> {
    const { procedureComplaintId } = await createDraftProcedureComplaint({
        namePrefix,
    });
    const { documentId } =
        await createComplaintPdfDocument(procedureComplaintId);
    const attachment = await createComplaintPdfDocument(procedureComplaintId);
    expectSuccessResult(
        await fillProcedureComplaintAction(
            buildFillProcedureComplaintInput(procedureComplaintId, documentId, {
                additionalDocumentIds: [attachment.documentId],
            }),
        ),
    );

    return { procedureComplaintId, attachedDocumentId: attachment.documentId };
}

describe("getComplaintDocumentDownloadUrlAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("returns a download url for the complaint document", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createComplaintWithAttachment("DownloadComplaint Main");

            // Act
            const result = await getComplaintDocumentDownloadUrlAction({
                procedureComplaintId,
                documentField: complaintDocumentField.complaint,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBeTruthy();
        });

        it("returns a download url for an accompanying document the complaint holds", async () => {
            // Arrange
            const { procedureComplaintId, attachedDocumentId } =
                await createComplaintWithAttachment("DownloadComplaint Attach");

            // Act
            const result = await getComplaintDocumentDownloadUrlAction({
                procedureComplaintId,
                documentField: complaintDocumentField.additional,
                documentId: attachedDocumentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBeTruthy();
        });

        it.each(Object.values(ProcedureComplaintDecisionType))(
            "returns a download url for a %s",
            async (type) => {
                // Arrange
                const { procedureComplaintId, decisionDocumentId } =
                    await createProcedureComplaintWithDecision({
                        namePrefix: `DownloadComplaint ${type}`,
                        type,
                    });

                // Act
                const result = await getComplaintDocumentDownloadUrlAction({
                    procedureComplaintId,
                    documentField: complaintDocumentField.decision,
                    documentId: decisionDocumentId,
                });

                // Assert
                expectSuccessResult(result);
                expect(result.value.url).toBeTruthy();
            },
        );
    });

    describe("failure", () => {
        it("does not find an accompanying document the complaint does not hold", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createComplaintWithAttachment(
                    "DownloadComplaint Foreign",
                );
            const unattached =
                await createComplaintPdfDocument(procedureComplaintId);

            // Act
            const result = await getComplaintDocumentDownloadUrlAction({
                procedureComplaintId,
                documentField: complaintDocumentField.additional,
                documentId: unattached.documentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find an accompanying document when no document id is named", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createComplaintWithAttachment("DownloadComplaint NoId");

            // Act
            const result = await getComplaintDocumentDownloadUrlAction({
                procedureComplaintId,
                documentField: complaintDocumentField.additional,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find a decision the complaint does not hold", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createProcedureComplaintWithDecision({
                    namePrefix: "DownloadComplaint ForeignDecision",
                });
            const unattached =
                await createComplaintPdfDocument(procedureComplaintId);

            // Act
            const result = await getComplaintDocumentDownloadUrlAction({
                procedureComplaintId,
                documentField: complaintDocumentField.decision,
                documentId: unattached.documentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids an officer of another organization", async () => {
            // Arrange
            const { procedureComplaintId, attachedDocumentId } =
                await createComplaintWithAttachment(
                    "DownloadComplaint CrossOrg",
                );
            await signInAsOtherConcedentOfficer();

            // Act & Assert
            await expect(
                getComplaintDocumentDownloadUrlAction({
                    procedureComplaintId,
                    documentField: complaintDocumentField.additional,
                    documentId: attachedDocumentId,
                }),
            ).rejects.toThrow();
        });
    });
});
