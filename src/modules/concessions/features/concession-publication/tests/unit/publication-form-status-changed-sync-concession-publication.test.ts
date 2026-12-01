import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import { buildConcessionPublication } from "./concession-publication-fixtures";

const { findForUpdateMock, updateMock, resolveStatusToMirrorMock } = vi.hoisted(
    () => ({
        findForUpdateMock: vi.fn(),
        updateMock: vi.fn(),
        resolveStatusToMirrorMock: vi.fn(),
    }),
);

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findByPublicationFormIdForUpdate: findForUpdateMock,
        update: updateMock,
    },
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: {
        resolveStatusToMirror: resolveStatusToMirrorMock,
    },
}));

const { PublicationFormStatusChangedSyncConcessionPublication } = await import(
    "../../application/domain-event-handlers/publication-form-status-changed-sync-concession-publication"
);

const publicationFormId = createUuid();
const publishedAt = new Date("2026-03-19T09:00:00.000Z");
const statusChange = PublicationFormStatusChangedEvent.create({
    publicationFormId,
    status: PublicationFormStatus.Published,
    previousStatus: PublicationFormStatus.Submitted,
    publishedAt: publishedAt.toISOString(),
});

beforeEach(() => {
    vi.clearAllMocks();
});

describe("PublicationFormStatusChangedSyncConcessionPublication", () => {
    describe("success", () => {
        it("mirrors the form's resolved status onto the locked concession publication and saves it", async () => {
            // Arrange
            const concessionPublication = buildConcessionPublication({
                publicationFormId,
                status: ConcessionPublicationStatus.Submitted,
            });
            findForUpdateMock.mockResolvedValue(concessionPublication);
            resolveStatusToMirrorMock.mockResolvedValue({
                status: ConcessionPublicationStatus.Published,
                publishedAt,
            });

            // Act
            await PublicationFormStatusChangedSyncConcessionPublication.handle(
                statusChange,
            );

            // Assert
            expect(findForUpdateMock).toHaveBeenCalledWith(publicationFormId);
            expect(resolveStatusToMirrorMock).toHaveBeenCalledWith(
                statusChange,
            );
            expect(concessionPublication.status).toBe(
                ConcessionPublicationStatus.Published,
            );
            expect(updateMock).toHaveBeenCalledWith(concessionPublication);
        });

        it("does nothing when no concession publication is linked to the form", async () => {
            // Arrange
            findForUpdateMock.mockResolvedValue(null);

            // Act
            await PublicationFormStatusChangedSyncConcessionPublication.handle(
                statusChange,
            );

            // Assert
            expect(resolveStatusToMirrorMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("leaves the concession publication untouched when the form has no status to mirror", async () => {
            // Arrange
            const concessionPublication = buildConcessionPublication({
                publicationFormId,
                status: ConcessionPublicationStatus.Submitted,
            });
            findForUpdateMock.mockResolvedValue(concessionPublication);
            resolveStatusToMirrorMock.mockResolvedValue(null);

            // Act
            await PublicationFormStatusChangedSyncConcessionPublication.handle(
                statusChange,
            );

            // Assert
            expect(concessionPublication.status).toBe(
                ConcessionPublicationStatus.Submitted,
            );
            expect(updateMock).not.toHaveBeenCalled();
        });
    });
});
