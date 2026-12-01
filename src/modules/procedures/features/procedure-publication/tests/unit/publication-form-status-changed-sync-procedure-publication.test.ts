import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";

const {
    findForUpdateMock,
    updateMock,
    resolveStatusToMirrorMock,
    syncStatusMock,
} = vi.hoisted(() => ({
    findForUpdateMock: vi.fn(),
    updateMock: vi.fn(),
    resolveStatusToMirrorMock: vi.fn(),
    syncStatusMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: {
            resolveStatusToMirror: resolveStatusToMirrorMock,
        },
    }),
);
vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findByPublicationFormIdForUpdate: findForUpdateMock,
        update: updateMock,
    },
}));

const { PublicationFormStatusChangedSyncProcedurePublication } = await import(
    "../../application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication"
);

const publicationFormId = createUuid();
const publishedAt = new Date("2026-10-10T09:00:00.000Z");
const event = {
    payload: {
        publicationFormId,
        status: PublicationFormStatus.Published,
    },
} as unknown as PublicationFormStatusChangedEvent;

beforeEach(() => {
    vi.clearAllMocks();
    findForUpdateMock.mockResolvedValue({ syncStatus: syncStatusMock });
    resolveStatusToMirrorMock.mockResolvedValue({
        status: PublicationFormStatus.Published,
        publishedAt,
    });
});

describe("PublicationFormStatusChangedSyncProcedurePublication", () => {
    describe("success", () => {
        it("does nothing when the publication form has no procedure publication", async () => {
            // Arrange
            findForUpdateMock.mockResolvedValue(null);

            // Act
            await PublicationFormStatusChangedSyncProcedurePublication.handle(
                event,
            );

            // Assert
            expect(resolveStatusToMirrorMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("leaves the publication unchanged when there is no status to mirror", async () => {
            // Arrange
            resolveStatusToMirrorMock.mockResolvedValue(null);

            // Act
            await PublicationFormStatusChangedSyncProcedurePublication.handle(
                event,
            );

            // Assert
            expect(syncStatusMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("mirrors the form's status and publication date onto the procedure publication", async () => {
            // Arrange
            const procedurePublication = { syncStatus: syncStatusMock };
            findForUpdateMock.mockResolvedValue(procedurePublication);

            // Act
            await PublicationFormStatusChangedSyncProcedurePublication.handle(
                event,
            );

            // Assert
            expect(resolveStatusToMirrorMock).toHaveBeenCalledWith(event);
            expect(syncStatusMock).toHaveBeenCalledWith(
                PublicationFormStatus.Published,
                publishedAt,
            );
            expect(updateMock).toHaveBeenCalledWith(procedurePublication);
        });
    });
});
