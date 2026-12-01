import type { DomainEventHandler } from "../../../application/domain-events";
import { getBlobClient } from "../../../infrastructure/blob-storage";
import { logger } from "../../../infrastructure/logging";
import type { DocumentDeletedEvent } from "../../domain/domain-events";
import { DocumentDeletedEvent as DocumentDeletedEventDefinition } from "../../domain/domain-events";
import { documentRepository } from "../../infrastructure/document-repository";

export const DocumentDeletedDeleteBlob = {
    eventType: DocumentDeletedEventDefinition.type,
    name: "document.deleted-delete-blob",
    async handle(event: DocumentDeletedEvent): Promise<void> {
        const { bucket, cloudName } = event.payload;

        const isStillReferenced =
            await documentRepository.existsByBucketAndCloudName(
                bucket,
                cloudName,
            );

        if (isStillReferenced) {
            return;
        }

        try {
            await getBlobClient().deleteObject({
                bucket: { name: bucket },
                key: cloudName,
            });
        } catch (error) {
            // This queue has retryLimit: 0, so a failure here permanently
            // orphans the blob unless it is logged with enough context to
            // find and remediate it manually.
            logger.error(error, "document.deleted-delete-blob-failed", {
                bucket,
                cloudName,
            });
            throw error;
        }
    },
} satisfies DomainEventHandler<DocumentDeletedEvent>;
