import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";

const { enqueueMock, findNamingByPublicationFormIdMock } = vi.hoisted(() => ({
    enqueueMock: vi.fn(),
    findNamingByPublicationFormIdMock: vi.fn(),
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    enqueuePublicationFormDocument: enqueueMock,
}));

vi.mock(
    "../../infrastructure/concession-execution-info-read-only-repository",
    () => ({
        concessionExecutionInfoReadOnlyRepository: {
            findNamingByPublicationFormId: findNamingByPublicationFormIdMock,
        },
    }),
);

const { PublicationFormPublishedStoreExecutionInfoDocument } = await import(
    "../../application/domain-event-handlers/publication-form-published-store-execution-info-document"
);

const publicationFormId = "3c9f2a71-6d0b-4a58-9c2e-7f1b5d8e4a03";
const reportingYear = 2025;
const concessionName = "Концесия за морски плаж Централен";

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

describe("PublicationFormPublishedStoreExecutionInfoDocument", () => {
    beforeEach(() => {
        enqueueMock.mockReset();
        findNamingByPublicationFormIdMock.mockReset();
    });

    describe("success", () => {
        it("schedules the report document titled by its year and concession name when the report is published", async () => {
            // Arrange
            findNamingByPublicationFormIdMock.mockResolvedValue({
                publicationFormId,
                reportingYear,
                concessionName,
            });

            // Act
            await PublicationFormPublishedStoreExecutionInfoDocument.handle(
                statusChangedEvent(PublicationFormStatus.Published),
            );

            // Assert
            expect(enqueueMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword: str.concessions.executionInfo.documentTitle,
                titleValues: { year: String(reportingYear), concessionName },
                fileNameKeyword: str.concessions.executionInfo.formTitle,
                fileNameValues: { year: String(reportingYear) },
            });
        });

        it("ignores a status change that is not a publication", async () => {
            // Arrange
            findNamingByPublicationFormIdMock.mockResolvedValue({
                publicationFormId,
                reportingYear,
                concessionName,
            });

            // Act
            await PublicationFormPublishedStoreExecutionInfoDocument.handle(
                statusChangedEvent(PublicationFormStatus.ReadyToSubmit),
            );

            // Assert
            expect(enqueueMock).not.toHaveBeenCalled();
        });

        it("ignores a published form no report owns", async () => {
            // Arrange
            findNamingByPublicationFormIdMock.mockResolvedValue(null);

            // Act
            await PublicationFormPublishedStoreExecutionInfoDocument.handle(
                statusChangedEvent(PublicationFormStatus.Published),
            );

            // Assert
            expect(enqueueMock).not.toHaveBeenCalled();
        });
    });
});
