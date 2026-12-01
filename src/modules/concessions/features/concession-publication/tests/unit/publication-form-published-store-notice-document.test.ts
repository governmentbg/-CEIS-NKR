import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";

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

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findByPublicationFormId: findByPublicationFormIdMock,
    },
}));

const { PublicationFormPublishedStoreNoticeDocument } = await import(
    "../../application/domain-event-handlers/publication-form-published-store-notice-document"
);

const publicationFormId = "3c9f2a71-6d0b-4a58-9c2e-7f1b5d8e4a03";

function statusChangedEvent(
    status: PublicationFormStatus,
): PublicationFormStatusChangedEvent {
    return PublicationFormStatusChangedEvent.create({
        publicationFormId,
        status,
        previousStatus: PublicationFormStatus.Submitted,
        publishedAt:
            status === PublicationFormStatus.Published
                ? "2026-03-19T09:00:00.000Z"
                : null,
    });
}

function mockLink(formKey: ConcessionPublicationFormKey): void {
    findByPublicationFormIdMock.mockResolvedValue({
        publicationFormId,
        formKey,
    });
}

describe("PublicationFormPublishedStoreNoticeDocument", () => {
    beforeEach(() => {
        enqueueMock.mockReset();
        findByPublicationFormIdMock.mockReset();
    });

    describe("success", () => {
        it("schedules the notice document when the award notice is published", async () => {
            // Arrange
            mockLink(ConcessionPublicationFormKey.TedAwardNotice);

            // Act
            await PublicationFormPublishedStoreNoticeDocument.handle(
                statusChangedEvent(PublicationFormStatus.Published),
            );

            // Assert
            expect(enqueueMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword: str.concessions.publication.formNames.tedCan32,
            });
        });

        it("titles an amendment notice as an amendment, not as the award notice", async () => {
            // Arrange
            mockLink(ConcessionPublicationFormKey.BgConcessionAmendmentNotice);

            // Act
            await PublicationFormPublishedStoreNoticeDocument.handle(
                statusChangedEvent(PublicationFormStatus.Published),
            );

            // Assert
            expect(enqueueMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword:
                    str.concessions.publication.formNames.bgAmendmentNotice,
            });
        });

        it("ignores a status change that is not a publication", async () => {
            // Arrange
            mockLink(ConcessionPublicationFormKey.BgZuchkAwardNotice);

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
