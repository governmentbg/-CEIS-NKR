import { describe, expect, it } from "vitest";

import { capturedBlobDeletions } from "@/tests/integration/context";

import { documentService } from "../../application/document-service";
import { DocumentDeletedDeleteBlob } from "../../application/domain-event-handlers/document-deleted-delete-blob";
import { documentTestingRepository } from "./document-testing-repository";

type DocumentDeletedDomainEvent = Parameters<
    typeof DocumentDeletedDeleteBlob.handle
>[0];

function buildEvent(
    payload: DocumentDeletedDomainEvent["payload"],
): DocumentDeletedDomainEvent {
    return {
        type: DocumentDeletedDeleteBlob.eventType as DocumentDeletedDomainEvent["type"],
        payload,
    };
}

async function createDocument() {
    const created = await documentService.createGeneratedDocument({
        body: Buffer.from("fixture"),
        contentType: "image/png",
        name: "fixture.png",
        scopeId: null,
    });
    if (!created.isSuccess) {
        throw new Error(
            "Expected createGeneratedDocument to succeed in test setup",
        );
    }

    const document = await documentTestingRepository.findById(
        created.value.documentId,
    );
    if (!document) {
        throw new Error("Expected the generated document to be persisted");
    }

    return { documentId: created.value.documentId, document };
}

describe("DocumentDeletedDeleteBlob", () => {
    describe("success", () => {
        it("does not delete the blob while a document record still references it", async () => {
            // Arrange
            const { documentId, document } = await createDocument();

            // Act
            await DocumentDeletedDeleteBlob.handle(
                buildEvent({
                    documentId,
                    bucket: document.bucket,
                    cloudName: document.cloudName,
                }),
            );

            // Assert
            expect(
                capturedBlobDeletions.some(
                    (deletion) => deletion.key === document.cloudName,
                ),
            ).toBe(false);
        });

        it("deletes the blob once no document record references it", async () => {
            // Arrange
            const { documentId, document } = await createDocument();
            await documentService.deleteById(documentId);

            // Act
            await DocumentDeletedDeleteBlob.handle(
                buildEvent({
                    documentId,
                    bucket: document.bucket,
                    cloudName: document.cloudName,
                }),
            );

            // Assert
            expect(
                capturedBlobDeletions.some(
                    (deletion) => deletion.key === document.cloudName,
                ),
            ).toBe(true);
        });
    });
});
