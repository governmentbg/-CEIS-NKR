import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { formatMintedPublicationNumber } from "@/building-blocks/domain/minted-publication-number";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { buildConcessionPublication } from "./concession-publication-fixtures";

const {
    findByPublicationFormIdForUpdateMock,
    stampPublishedIdentityMock,
    loadPublicationSetSiblingsMock,
    getPublishedNoticeReferenceMock,
    nextSequenceValueMock,
    openConcessionMock,
} = vi.hoisted(() => ({
    findByPublicationFormIdForUpdateMock: vi.fn(),
    stampPublishedIdentityMock: vi.fn(),
    loadPublicationSetSiblingsMock: vi.fn(),
    getPublishedNoticeReferenceMock: vi.fn(),
    nextSequenceValueMock: vi.fn(),
    openConcessionMock: vi.fn(),
}));

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findByPublicationFormIdForUpdate: findByPublicationFormIdForUpdateMock,
        stampPublishedIdentity: stampPublishedIdentityMock,
    },
}));

vi.mock("@/building-blocks/infrastructure/publication-numbering", () => ({
    bulgarianNoticePublicationNumberSequenceName: "bulgarian-notice",
    publicationNumberSequenceRepository: {
        nextValue: nextSequenceValueMock,
    },
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: {
        getPublishedNoticeReference: getPublishedNoticeReferenceMock,
    },
}));

vi.mock("../../application/concession-publication-set", async (original) => ({
    ...(await original<
        typeof import("../../application/concession-publication-set")
    >()),
    loadPublicationSetSiblings: loadPublicationSetSiblingsMock,
}));

vi.mock("@/modules/concessions/features/concession", () => ({
    openConcession: openConcessionMock,
}));

const { PublicationFormPublishedOpenConcession } = await import(
    "../../application/domain-event-handlers/publication-form-published-open-concession"
);

const publicationFormId = createUuid();
const publishedAt = new Date("2026-03-19T09:00:00.000Z");
const noticeIdentifier = "2026/S 123-456789";
const publicationNumber = "2026-000123";
const mintedSequence = 123;

function statusChange(
    status: PublicationFormStatus,
    eventPublishedAt: string | null = publishedAt.toISOString(),
) {
    return PublicationFormStatusChangedEvent.create({
        publicationFormId,
        status,
        previousStatus: PublicationFormStatus.Submitted,
        publishedAt: eventPublishedAt,
    });
}

function notice() {
    return buildConcessionPublication({
        publicationFormId,
        formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
        kind: ConcessionPublicationKind.AwardNotice,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    loadPublicationSetSiblingsMock.mockResolvedValue([]);
    nextSequenceValueMock.mockResolvedValue(mintedSequence);
    openConcessionMock.mockResolvedValue(success());
});

afterEach(() => {
    vi.useRealTimers();
});

describe("PublicationFormPublishedOpenConcession", () => {
    describe("success", () => {
        it("stamps the published identity with a minted number and opens the concession on the publication date", async () => {
            // Arrange
            const link = notice();
            findByPublicationFormIdForUpdateMock.mockResolvedValue(link);
            getPublishedNoticeReferenceMock.mockResolvedValue({
                noticeIdentifier,
                publicationNumber: null,
            });

            // Act
            await PublicationFormPublishedOpenConcession.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(getPublishedNoticeReferenceMock).toHaveBeenCalledWith(
                publicationFormId,
            );
            expect(nextSequenceValueMock).toHaveBeenCalledWith(
                "bulgarian-notice",
            );
            expect(stampPublishedIdentityMock).toHaveBeenCalledWith(link);
            expect(link.noticeIdentifier).toBe(noticeIdentifier);
            expect(link.publicationNumber).toBe(
                formatMintedPublicationNumber(mintedSequence),
            );
            expect(loadPublicationSetSiblingsMock).toHaveBeenCalledWith(link);
            expect(openConcessionMock).toHaveBeenCalledWith(
                link.concessionId,
                publishedAt,
            );
        });

        it("keeps the publication number the form already carries without minting one", async () => {
            // Arrange
            const link = notice();
            findByPublicationFormIdForUpdateMock.mockResolvedValue(link);
            getPublishedNoticeReferenceMock.mockResolvedValue({
                noticeIdentifier,
                publicationNumber,
            });

            // Act
            await PublicationFormPublishedOpenConcession.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(nextSequenceValueMock).not.toHaveBeenCalled();
            expect(link.publicationNumber).toBe(publicationNumber);
        });

        it("skips stamping the identity while the form has no published reference", async () => {
            // Arrange
            findByPublicationFormIdForUpdateMock.mockResolvedValue(notice());
            getPublishedNoticeReferenceMock.mockResolvedValue(null);

            // Act
            await PublicationFormPublishedOpenConcession.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(stampPublishedIdentityMock).not.toHaveBeenCalled();
            expect(openConcessionMock).toHaveBeenCalledTimes(1);
        });

        it("opens the concession at the current time when the event carries no published date", async () => {
            // Arrange
            vi.useFakeTimers();
            const now = new Date("2026-04-02T10:30:00.000Z");
            vi.setSystemTime(now);
            const link = notice();
            findByPublicationFormIdForUpdateMock.mockResolvedValue(link);
            getPublishedNoticeReferenceMock.mockResolvedValue(null);

            // Act
            await PublicationFormPublishedOpenConcession.handle(
                statusChange(PublicationFormStatus.Published, null),
            );

            // Assert
            expect(openConcessionMock).toHaveBeenCalledWith(
                link.concessionId,
                now,
            );
        });

        it("ignores a status change that is not a publication", async () => {
            // Arrange
            const event = statusChange(PublicationFormStatus.Submitted);

            // Act
            await PublicationFormPublishedOpenConcession.handle(event);

            // Assert
            expect(findByPublicationFormIdForUpdateMock).not.toHaveBeenCalled();
            expect(openConcessionMock).not.toHaveBeenCalled();
        });

        it("does nothing when no concession publication is linked to the form", async () => {
            // Arrange
            findByPublicationFormIdForUpdateMock.mockResolvedValue(null);

            // Act
            await PublicationFormPublishedOpenConcession.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(openConcessionMock).not.toHaveBeenCalled();
        });

        it("leaves an amendment notice to the amendment handler instead of opening the concession", async () => {
            // Arrange
            findByPublicationFormIdForUpdateMock.mockResolvedValue(
                buildConcessionPublication({
                    publicationFormId,
                    kind: ConcessionPublicationKind.AmendmentNotice,
                }),
            );
            getPublishedNoticeReferenceMock.mockResolvedValue(null);

            // Act
            await PublicationFormPublishedOpenConcession.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(loadPublicationSetSiblingsMock).not.toHaveBeenCalled();
            expect(openConcessionMock).not.toHaveBeenCalled();
        });

        it("waits for the rest of the set to publish before opening the concession", async () => {
            // Arrange
            findByPublicationFormIdForUpdateMock.mockResolvedValue(notice());
            getPublishedNoticeReferenceMock.mockResolvedValue(null);
            loadPublicationSetSiblingsMock.mockResolvedValue([
                {
                    publication: buildConcessionPublication(),
                    formStatus: PublicationFormStatus.Submitted,
                },
            ]);

            // Act
            await PublicationFormPublishedOpenConcession.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(openConcessionMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("throws naming the concession when it cannot be opened", async () => {
            // Arrange
            const link = notice();
            findByPublicationFormIdForUpdateMock.mockResolvedValue(link);
            getPublishedNoticeReferenceMock.mockResolvedValue(null);
            openConcessionMock.mockResolvedValue(
                failure({
                    kind: failureKind.state,
                    messageKeyword: "concession.open.blocked",
                }),
            );

            // Act
            const handle = PublicationFormPublishedOpenConcession.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            await expect(handle).rejects.toThrow(
                `Opening concession ${link.concessionId} after publication of form ${publicationFormId} failed: concession.open.blocked`,
            );
        });
    });
});
