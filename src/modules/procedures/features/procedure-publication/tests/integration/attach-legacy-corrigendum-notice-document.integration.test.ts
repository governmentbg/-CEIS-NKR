import { describe, expect, it } from "vitest";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { attachLegacyCorrigendumNoticeDocument } from "../../application/attach-legacy-corrigendum-notice-document/attach-legacy-corrigendum-notice-document";
import { openPublishedProcedure } from "./bgp001-publication-fixture";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

async function insertPublishedCorrigendum() {
    const notice = await openPublishedProcedure();
    const answers = await procedurePublicationTestingRepository.findFormAnswers(
        notice.publicationFormId,
    );

    if (!answers) {
        throw new Error("Expected the published notice's answers.");
    }

    const corrigendum =
        await procedurePublicationTestingRepository.insertPublishedCorrigendum({
            procedureId: notice.procedureId,
            correctsPublicationId: notice.procedurePublicationId,
            noticeIdentifier: "legacy-corrigendum",
            answers,
        });

    return { notice, corrigendum };
}

async function createDocumentId(scopeId: string): Promise<string> {
    return (await createPublicImageDocument({ scopeId })).documentId;
}

describe("attachLegacyCorrigendumNoticeDocument", () => {
    describe("success", () => {
        it("links the correction notice on the corrigendum's publication", async () => {
            // Arrange
            const { corrigendum } = await insertPublishedCorrigendum();
            const documentId = await createDocumentId(
                corrigendum.publicationFormId,
            );

            // Act
            const isAttached = await executeInTransaction(() =>
                attachLegacyCorrigendumNoticeDocument(
                    corrigendum.publicationFormId,
                    documentId,
                ),
            );

            // Assert
            expect(isAttached).toBe(true);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendum.id,
                );
            expect(link?.corrigendumNoticeDocumentId).toBe(documentId);
        });

        it("returns false for a corrigendum that already has its correction notice", async () => {
            // Arrange
            const { corrigendum } = await insertPublishedCorrigendum();
            const [firstDocumentId, secondDocumentId] = await Promise.all([
                createDocumentId(corrigendum.publicationFormId),
                createDocumentId(corrigendum.publicationFormId),
            ]);
            await executeInTransaction(() =>
                attachLegacyCorrigendumNoticeDocument(
                    corrigendum.publicationFormId,
                    firstDocumentId,
                ),
            );

            // Act
            const isAttached = await executeInTransaction(() =>
                attachLegacyCorrigendumNoticeDocument(
                    corrigendum.publicationFormId,
                    secondDocumentId,
                ),
            );

            // Assert
            expect(isAttached).toBe(false);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendum.id,
                );
            expect(link?.corrigendumNoticeDocumentId).toBe(firstDocumentId);
        });

        it("returns false for a form published as the concession notice", async () => {
            // Arrange
            const { notice } = await insertPublishedCorrigendum();
            const documentId = await createDocumentId(notice.publicationFormId);

            // Act
            const isAttached = await executeInTransaction(() =>
                attachLegacyCorrigendumNoticeDocument(
                    notice.publicationFormId,
                    documentId,
                ),
            );

            // Assert
            expect(isAttached).toBe(false);
        });
    });
});
