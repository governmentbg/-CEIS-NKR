import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { findLinkMock, getConcessionMock } = vi.hoisted(() => ({
    findLinkMock: vi.fn(),
    getConcessionMock: vi.fn(),
}));

vi.mock(
    "../../infrastructure/concession-publication-read-only-repository",
    () => ({
        concessionPublicationReadOnlyRepository: { findById: findLinkMock },
    }),
);

vi.mock("@/modules/concessions/features/concession", () => ({
    getConcession: getConcessionMock,
}));

const { loadPublicationForAction } = await import(
    "../../application/load-publication-for-action"
);

const concessionPublicationId = createUuid();
const concessionId = createUuid();
const publicationFormId = createUuid();
const concession = { id: concessionId };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("loadPublicationForAction", () => {
    describe("success", () => {
        it("returns the concession and form of the publication", async () => {
            // Arrange
            findLinkMock.mockResolvedValue({ concessionId, publicationFormId });
            getConcessionMock.mockResolvedValue(concession);

            // Act
            const target = await loadPublicationForAction(
                concessionPublicationId,
            );

            // Assert
            expect(findLinkMock).toHaveBeenCalledWith(concessionPublicationId);
            expect(getConcessionMock).toHaveBeenCalledWith(concessionId);
            expect(target).toEqual({ concession, publicationFormId });
        });

        it("returns null when the publication does not exist", async () => {
            // Arrange
            findLinkMock.mockResolvedValue(null);

            // Act
            const target = await loadPublicationForAction(
                concessionPublicationId,
            );

            // Assert
            expect(target).toBeNull();
            expect(getConcessionMock).not.toHaveBeenCalled();
        });

        it("returns null when the publication's concession does not exist", async () => {
            // Arrange
            findLinkMock.mockResolvedValue({ concessionId, publicationFormId });
            getConcessionMock.mockResolvedValue(null);

            // Act
            const target = await loadPublicationForAction(
                concessionPublicationId,
            );

            // Assert
            expect(target).toBeNull();
        });
    });
});
