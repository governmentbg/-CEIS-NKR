import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const {
    findLatestPublishedPublicationMock,
    findCorrigendumByProcedureIdMock,
    findFormByIdMock,
} = vi.hoisted(() => ({
    findLatestPublishedPublicationMock: vi.fn(),
    findCorrigendumByProcedureIdMock: vi.fn(),
    findFormByIdMock: vi.fn(),
}));

vi.mock(
    "../../infrastructure/procedure-publication-read-only-repository",
    () => ({
        procedurePublicationReadOnlyRepository: {
            findLatestPublishedPublication: findLatestPublishedPublicationMock,
        },
    }),
);
vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findCorrigendumByProcedureId: findCorrigendumByProcedureIdMock,
    },
}));
vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormReadOnlyRepository: {
        findById: findFormByIdMock,
    },
}));

const { getProcedureAmendmentPublicationComparisonSource } = await import(
    "../../application/get-procedure-amendment-publication-comparison-source/get-procedure-amendment-publication-comparison-source"
);

const originalProcedureId = createUuid();
const amendmentProcedureId = createUuid();
const originalPublicationFormId = createUuid();
const corrigendumPublicationFormId = createUuid();
const originalAnswers = { values: { concessionName: "Original" } };
const corrigendumAnswers = { values: { concessionName: "Corrigendum" } };

function publishedLink() {
    return { publicationFormId: originalPublicationFormId };
}

function corrigendumLink() {
    return { publicationFormId: corrigendumPublicationFormId };
}

beforeEach(() => {
    vi.clearAllMocks();
    findLatestPublishedPublicationMock.mockResolvedValue(publishedLink());
    findCorrigendumByProcedureIdMock.mockResolvedValue(corrigendumLink());
    findFormByIdMock.mockImplementation(async (formId: string) => {
        if (formId === originalPublicationFormId) {
            return { answers: originalAnswers };
        }

        return { answers: corrigendumAnswers };
    });
});

describe("getProcedureAmendmentPublicationComparisonSource", () => {
    describe("success", () => {
        it("returns the original's latest published answers and the amendment's corrigendum answers", async () => {
            // Act
            const source =
                await getProcedureAmendmentPublicationComparisonSource({
                    originalProcedureId,
                    amendmentProcedureId,
                });

            // Assert
            expect(findLatestPublishedPublicationMock).toHaveBeenCalledWith(
                originalProcedureId,
            );
            expect(findCorrigendumByProcedureIdMock).toHaveBeenCalledWith(
                amendmentProcedureId,
            );
            expect(source).toEqual({
                originalAnswers,
                amendmentAnswers: corrigendumAnswers,
            });
        });

        it("returns no original answers when the original was never published", async () => {
            // Arrange
            findLatestPublishedPublicationMock.mockResolvedValue(null);

            // Act
            const source =
                await getProcedureAmendmentPublicationComparisonSource({
                    originalProcedureId,
                    amendmentProcedureId,
                });

            // Assert
            expect(findFormByIdMock).not.toHaveBeenCalledWith(
                originalPublicationFormId,
            );
            expect(source).toEqual({
                originalAnswers: null,
                amendmentAnswers: corrigendumAnswers,
            });
        });

        it("returns no amendment answers until the amendment creates a corrigendum", async () => {
            // Arrange
            findCorrigendumByProcedureIdMock.mockResolvedValue(null);

            // Act
            const source =
                await getProcedureAmendmentPublicationComparisonSource({
                    originalProcedureId,
                    amendmentProcedureId,
                });

            // Assert
            expect(findFormByIdMock).not.toHaveBeenCalledWith(
                corrigendumPublicationFormId,
            );
            expect(source).toEqual({
                originalAnswers,
                amendmentAnswers: null,
            });
        });

        it("returns no original answers when the original's publication form cannot be found", async () => {
            // Arrange
            findFormByIdMock.mockImplementation(async (formId: string) =>
                formId === originalPublicationFormId
                    ? null
                    : { answers: corrigendumAnswers },
            );

            // Act
            const source =
                await getProcedureAmendmentPublicationComparisonSource({
                    originalProcedureId,
                    amendmentProcedureId,
                });

            // Assert
            expect(source).toEqual({
                originalAnswers: null,
                amendmentAnswers: corrigendumAnswers,
            });
        });
    });
});
