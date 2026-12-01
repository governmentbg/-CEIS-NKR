import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";
import { PublicationFormPublishedConfirmHeldCompanionForms } from "../../application/domain-event-handlers/publication-form-published-confirm-held-companion-forms";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { buildConcessionPublication } from "./concession-publication-fixtures";

const {
    findByPublicationFormIdMock,
    loadPublicationSetSiblingsMock,
    confirmPublicationMock,
} = vi.hoisted(() => ({
    findByPublicationFormIdMock: vi.fn(),
    loadPublicationSetSiblingsMock: vi.fn(),
    confirmPublicationMock: vi.fn(),
}));

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findByPublicationFormId: findByPublicationFormIdMock,
    },
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: { confirmPublication: confirmPublicationMock },
}));

vi.mock("../../application/concession-publication-set", async (original) => ({
    ...(await original<
        typeof import("../../application/concession-publication-set")
    >()),
    loadPublicationSetSiblings: loadPublicationSetSiblingsMock,
}));

const publicationFormId = createUuid();
const publishedAt = "2026-03-19T09:00:00.000Z";

function statusChange(
    status: PublicationFormStatus,
    eventPublishedAt: string | null = publishedAt,
) {
    return PublicationFormStatusChangedEvent.create({
        publicationFormId,
        status,
        previousStatus: PublicationFormStatus.Submitted,
        publishedAt: eventPublishedAt,
    });
}

function heldCompanion() {
    return buildConcessionPublication({
        formKey: ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("PublicationFormPublishedConfirmHeldCompanionForms", () => {
    describe("success", () => {
        it("confirms each held companion form with the published date", async () => {
            // Arrange
            const published = buildConcessionPublication({ publicationFormId });
            const companion = heldCompanion();
            findByPublicationFormIdMock.mockResolvedValue(published);
            loadPublicationSetSiblingsMock.mockResolvedValue([
                {
                    publication: companion,
                    formStatus: PublicationFormStatus.Submitted,
                },
            ]);
            confirmPublicationMock.mockResolvedValue(success());

            // Act
            await PublicationFormPublishedConfirmHeldCompanionForms.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(loadPublicationSetSiblingsMock).toHaveBeenCalledWith(
                published,
            );
            expect(confirmPublicationMock).toHaveBeenCalledWith(
                companion.publicationFormId,
                {
                    publishedAt: new Date(publishedAt),
                    confirmedBy: "companion",
                },
            );
        });

        it("confirms a held companion without a published date when the event carries none", async () => {
            // Arrange
            findByPublicationFormIdMock.mockResolvedValue(
                buildConcessionPublication({ publicationFormId }),
            );
            const companion = heldCompanion();
            loadPublicationSetSiblingsMock.mockResolvedValue([
                {
                    publication: companion,
                    formStatus: PublicationFormStatus.Submitted,
                },
            ]);
            confirmPublicationMock.mockResolvedValue(success());

            // Act
            await PublicationFormPublishedConfirmHeldCompanionForms.handle(
                statusChange(PublicationFormStatus.Published, null),
            );

            // Assert
            expect(confirmPublicationMock).toHaveBeenCalledWith(
                companion.publicationFormId,
                { publishedAt: undefined, confirmedBy: "companion" },
            );
        });

        it("ignores a status change that is not a publication", async () => {
            // Arrange
            const event = statusChange(PublicationFormStatus.Submitted);

            // Act
            await PublicationFormPublishedConfirmHeldCompanionForms.handle(
                event,
            );

            // Assert
            expect(findByPublicationFormIdMock).not.toHaveBeenCalled();
            expect(confirmPublicationMock).not.toHaveBeenCalled();
        });

        it("does nothing when no concession publication is linked to the form", async () => {
            // Arrange
            findByPublicationFormIdMock.mockResolvedValue(null);

            // Act
            await PublicationFormPublishedConfirmHeldCompanionForms.handle(
                statusChange(PublicationFormStatus.Published),
            );

            // Assert
            expect(loadPublicationSetSiblingsMock).not.toHaveBeenCalled();
            expect(confirmPublicationMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("throws naming the held form when its confirmation fails", async () => {
            // Arrange
            const published = buildConcessionPublication({ publicationFormId });
            const companion = heldCompanion();
            findByPublicationFormIdMock.mockResolvedValue(published);
            loadPublicationSetSiblingsMock.mockResolvedValue([
                {
                    publication: companion,
                    formStatus: PublicationFormStatus.Submitted,
                },
            ]);
            confirmPublicationMock.mockResolvedValue(
                failure({
                    kind: failureKind.state,
                    messageKeyword: "publicationForm.confirm.blocked",
                }),
            );

            // Act
            const handle =
                PublicationFormPublishedConfirmHeldCompanionForms.handle(
                    statusChange(PublicationFormStatus.Published),
                );

            // Assert
            await expect(handle).rejects.toThrow(
                `Confirming held form ${companion.publicationFormId} after publication of form ${publicationFormId} failed: publicationForm.confirm.blocked`,
            );
        });
    });
});
