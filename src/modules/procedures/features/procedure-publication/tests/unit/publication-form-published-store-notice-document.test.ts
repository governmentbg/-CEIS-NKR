import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";

const { enqueueMock, findByPublicationFormIdMock } = vi.hoisted(() => ({
    enqueueMock: vi.fn(),
    findByPublicationFormIdMock: vi.fn(),
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    enqueuePublicationFormDocument: enqueueMock,
}));

vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findByPublicationFormId: findByPublicationFormIdMock,
    },
}));

const { PublicationFormPublishedStoreNoticeDocument } = await import(
    "../../application/domain-event-handlers/publication-form-published-store-notice-document"
);

const publicationFormId = "6f0f4c1e-0f5e-4f1a-9e2f-8b1d3c5a7e90";

function statusChangedEvent(
    status: PublicationFormStatus,
): PublicationFormStatusChangedEvent {
    return PublicationFormStatusChangedEvent.create({
        publicationFormId,
        status,
        previousStatus: PublicationFormStatus.Submitted,
        publishedAt:
            status === PublicationFormStatus.Published
                ? "2025-07-11T09:00:00.000Z"
                : null,
    });
}

function mockLink(kind: ProcedurePublicationKind): void {
    findByPublicationFormIdMock.mockResolvedValue({
        publicationFormId,
        formKey: TedPublicationFormKey.ConcessionNotice,
        kind,
    });
}

describe("PublicationFormPublishedStoreNoticeDocument", () => {
    beforeEach(() => {
        enqueueMock.mockReset();
        findByPublicationFormIdMock.mockReset();
    });

    describe("success", () => {
        it("schedules the notice document when the form is published", async () => {
            // Arrange
            mockLink(ProcedurePublicationKind.ConcessionNotice);

            // Act
            await PublicationFormPublishedStoreNoticeDocument.handle(
                statusChangedEvent(PublicationFormStatus.Published),
            );

            // Assert
            expect(enqueueMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword: str.procedures.publication.formNames.tedCn19,
            });
        });

        it("titles a corrigendum as a corrigendum, not as the notice it corrects", async () => {
            // Arrange
            mockLink(ProcedurePublicationKind.Corrigendum);

            // Act
            await PublicationFormPublishedStoreNoticeDocument.handle(
                statusChangedEvent(PublicationFormStatus.Published),
            );

            // Assert
            expect(enqueueMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword:
                    str.procedures.publication.formNames.tedCn19Corrigendum,
            });
        });

        it("ignores a status change that is not a publication", async () => {
            // Arrange
            mockLink(ProcedurePublicationKind.ConcessionNotice);

            // Act
            await PublicationFormPublishedStoreNoticeDocument.handle(
                statusChangedEvent(PublicationFormStatus.PublicationFailed),
            );

            // Assert
            expect(enqueueMock).not.toHaveBeenCalled();
        });

        it("ignores a published form this module does not own", async () => {
            // Arrange
            findByPublicationFormIdMock.mockResolvedValue(null);

            // Act
            await PublicationFormPublishedStoreNoticeDocument.handle(
                statusChangedEvent(PublicationFormStatus.Published),
            );

            // Assert
            expect(enqueueMock).not.toHaveBeenCalled();
        });
    });
});
