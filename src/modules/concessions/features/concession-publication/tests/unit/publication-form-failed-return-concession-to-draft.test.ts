import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { buildConcessionPublication } from "./concession-publication-fixtures";

const {
    findByPublicationFormIdMock,
    loadPublicationSetSiblingsMock,
    lockPublicationSetMock,
    unwindPublicationSetMock,
} = vi.hoisted(() => ({
    findByPublicationFormIdMock: vi.fn(),
    loadPublicationSetSiblingsMock: vi.fn(),
    lockPublicationSetMock: vi.fn(),
    unwindPublicationSetMock: vi.fn(),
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
    lockPublicationSet: lockPublicationSetMock,
    unwindPublicationSet: unwindPublicationSetMock,
}));

const { PublicationFormFailedReturnConcessionToDraft } = await import(
    "../../application/domain-event-handlers/publication-form-failed-return-concession-to-draft"
);

const publicationFormId = createUuid();

function statusChange(
    status: PublicationFormStatus,
    previousStatus: PublicationFormStatus | null,
) {
    return PublicationFormStatusChangedEvent.create({
        publicationFormId,
        status,
        previousStatus,
        publishedAt: null,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    unwindPublicationSetMock.mockResolvedValue(undefined);
});

describe("PublicationFormFailedReturnConcessionToDraft", () => {
    describe("success", () => {
        it("unwinds the set with its held siblings when a publication attempt fails", async () => {
            // Arrange
            const failedPublication = buildConcessionPublication({
                publicationFormId,
            });
            const held = buildConcessionPublication({
                concessionId: failedPublication.concessionId,
                formKey: ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
            });
            const published = buildConcessionPublication({
                concessionId: failedPublication.concessionId,
                formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
            });
            findByPublicationFormIdMock.mockResolvedValue(failedPublication);
            loadPublicationSetSiblingsMock.mockResolvedValue([
                {
                    publication: held,
                    formStatus: PublicationFormStatus.Submitted,
                },
                {
                    publication: published,
                    formStatus: PublicationFormStatus.Published,
                },
            ]);

            // Act
            await PublicationFormFailedReturnConcessionToDraft.handle(
                statusChange(
                    PublicationFormStatus.PublicationFailed,
                    PublicationFormStatus.Submitted,
                ),
            );

            // Assert
            expect(findByPublicationFormIdMock).toHaveBeenCalledWith(
                publicationFormId,
            );
            expect(lockPublicationSetMock).toHaveBeenCalledWith(
                failedPublication,
            );
            expect(unwindPublicationSetMock).toHaveBeenCalledWith(
                failedPublication,
                PublicationFormStatus.PublicationFailed,
                [
                    {
                        publication: held,
                        formStatus: PublicationFormStatus.Submitted,
                    },
                ],
            );
        });

        it("unwinds a failure whose event carries no previous status", async () => {
            // Arrange
            const failedPublication = buildConcessionPublication({
                publicationFormId,
            });
            findByPublicationFormIdMock.mockResolvedValue(failedPublication);
            loadPublicationSetSiblingsMock.mockResolvedValue([]);

            // Act
            await PublicationFormFailedReturnConcessionToDraft.handle(
                statusChange(PublicationFormStatus.PublicationFailed, null),
            );

            // Assert
            expect(unwindPublicationSetMock).toHaveBeenCalledWith(
                failedPublication,
                PublicationFormStatus.PublicationFailed,
                [],
            );
        });

        it("ignores a status change that is not a failed publication attempt", async () => {
            // Arrange
            const event = statusChange(
                PublicationFormStatus.Published,
                PublicationFormStatus.Submitted,
            );

            // Act
            await PublicationFormFailedReturnConcessionToDraft.handle(event);

            // Assert
            expect(findByPublicationFormIdMock).not.toHaveBeenCalled();
            expect(unwindPublicationSetMock).not.toHaveBeenCalled();
        });

        it("does nothing when no concession publication is linked to the form", async () => {
            // Arrange
            findByPublicationFormIdMock.mockResolvedValue(null);

            // Act
            await PublicationFormFailedReturnConcessionToDraft.handle(
                statusChange(
                    PublicationFormStatus.PublicationFailed,
                    PublicationFormStatus.Submitted,
                ),
            );

            // Assert
            expect(lockPublicationSetMock).not.toHaveBeenCalled();
            expect(unwindPublicationSetMock).not.toHaveBeenCalled();
        });
    });
});
