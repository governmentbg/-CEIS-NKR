import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";
import { PublicationFormPublishedApplyConcessionAmendment } from "../../application/domain-event-handlers/publication-form-published-apply-concession-amendment";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { buildConcessionPublication } from "./concession-publication-fixtures";

const {
    findByPublicationFormIdMock,
    loadPublicationSetSiblingsMock,
    applyConcessionAmendmentMock,
} = vi.hoisted(() => ({
    findByPublicationFormIdMock: vi.fn(),
    loadPublicationSetSiblingsMock: vi.fn(),
    applyConcessionAmendmentMock: vi.fn(),
}));

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findByPublicationFormId: findByPublicationFormIdMock,
    },
}));

vi.mock("../../application/concession-publication-set", async (original) => ({
    ...(await original<
        typeof import("../../application/concession-publication-set")
    >()),
    loadPublicationSetSiblings: loadPublicationSetSiblingsMock,
}));

vi.mock("@/modules/concessions/features/concession", () => ({
    applyConcessionAmendment: applyConcessionAmendmentMock,
}));

const publicationFormId = createUuid();

function statusChange(status: PublicationFormStatus) {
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

function amendmentNotice() {
    return buildConcessionPublication({
        publicationFormId,
        kind: ConcessionPublicationKind.AmendmentNotice,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("PublicationFormPublishedApplyConcessionAmendment", () => {
    describe("success", () => {
        it("applies the amendment back to its concession once every notice of the set has published", async () => {
            // Arrange
            const notice = amendmentNotice();
            findByPublicationFormIdMock.mockResolvedValue(notice);
            loadPublicationSetSiblingsMock.mockResolvedValue([]);
            applyConcessionAmendmentMock.mockResolvedValue(success());

            // Act
            await PublicationFormPublishedApplyConcessionAmendment.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(findByPublicationFormIdMock).toHaveBeenCalledWith(
                publicationFormId,
            );
            expect(loadPublicationSetSiblingsMock).toHaveBeenCalledWith(notice);
            expect(applyConcessionAmendmentMock).toHaveBeenCalledWith(
                notice.concessionId,
            );
        });

        it("ignores a status change that is not a publication", async () => {
            // Arrange
            const event = statusChange(PublicationFormStatus.Submitted);

            // Act
            await PublicationFormPublishedApplyConcessionAmendment.handle(
                event,
            );

            // Assert
            expect(findByPublicationFormIdMock).not.toHaveBeenCalled();
            expect(applyConcessionAmendmentMock).not.toHaveBeenCalled();
        });

        it("ignores a publication that is not an amendment notice", async () => {
            // Arrange
            findByPublicationFormIdMock.mockResolvedValue(
                buildConcessionPublication({
                    publicationFormId,
                    kind: ConcessionPublicationKind.AwardNotice,
                }),
            );

            // Act
            await PublicationFormPublishedApplyConcessionAmendment.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(loadPublicationSetSiblingsMock).not.toHaveBeenCalled();
            expect(applyConcessionAmendmentMock).not.toHaveBeenCalled();
        });

        it("waits for the rest of the set to publish before applying the amendment", async () => {
            // Arrange
            findByPublicationFormIdMock.mockResolvedValue(amendmentNotice());
            loadPublicationSetSiblingsMock.mockResolvedValue([
                {
                    publication: buildConcessionPublication(),
                    formStatus: PublicationFormStatus.Submitted,
                },
            ]);

            // Act
            await PublicationFormPublishedApplyConcessionAmendment.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(applyConcessionAmendmentMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("throws naming the concession and notice when the amendment cannot be applied", async () => {
            // Arrange
            const notice = amendmentNotice();
            findByPublicationFormIdMock.mockResolvedValue(notice);
            loadPublicationSetSiblingsMock.mockResolvedValue([]);
            applyConcessionAmendmentMock.mockResolvedValue(
                failure({
                    kind: failureKind.state,
                    messageKeyword: "amendment.apply.blocked",
                }),
            );

            // Act
            const handle =
                PublicationFormPublishedApplyConcessionAmendment.handle(
                    statusChange(PublicationFormStatus.Published),
                );

            // Assert
            await expect(handle).rejects.toThrow(
                `Applying amendment for concession ${notice.concessionId} after amendment notice ${publicationFormId} published failed: amendment.apply.blocked`,
            );
        });
    });
});
