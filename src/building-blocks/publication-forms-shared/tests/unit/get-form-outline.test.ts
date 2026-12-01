import { beforeEach, describe, expect, it, vi } from "vitest";
import { getFormSchema } from "../../application/catalog/get-form-schema";
import { getFirstSectionId } from "../../application/editing/get-form-outline";
import type { PublicationFormSchema } from "../../domain";
import { PublicationFormStatus } from "../../domain";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";

vi.mock("../../infrastructure/publication-form-read-only-repository", () => ({
    publicationFormReadOnlyRepository: { findById: vi.fn() },
}));
vi.mock("../../application/catalog/get-form-schema", () => ({
    getFormSchema: vi.fn(),
}));

const findById = vi.mocked(publicationFormReadOnlyRepository.findById);
const getFormSchemaMock = vi.mocked(getFormSchema);

const publicationFormId = "form-1";
const formKey = "ted:cn-19";
const providerVersion = "1.14.0";

function formView() {
    return {
        id: publicationFormId,
        formKey,
        kind: PublicationFormKind.EformsTed,
        providerVersion,
        status: PublicationFormStatus.Draft,
        answers: {
            formKey,
            providerVersion,
            values: {},
            repeatableInstances: {},
        },
        exportedDocumentId: null,
        isMigrated: false,
    };
}

beforeEach(() => {
    findById.mockReset();
    getFormSchemaMock.mockReset();
});

describe("getFirstSectionId", () => {
    describe("success", () => {
        it("returns null when the form schema for its version cannot be loaded", async () => {
            // Arrange
            findById.mockResolvedValue(formView());
            getFormSchemaMock.mockRejectedValue(new Error("unknown version"));

            // Act
            const sectionId = await getFirstSectionId(publicationFormId);

            // Assert
            expect(sectionId).toBeNull();
        });

        it("returns null for a migrated form without loading its schema", async () => {
            // Arrange
            findById.mockResolvedValue({ ...formView(), isMigrated: true });

            // Act
            const sectionId = await getFirstSectionId(publicationFormId);

            // Assert
            expect(sectionId).toBeNull();
            expect(getFormSchemaMock).not.toHaveBeenCalled();
        });

        it("returns null when the publication form does not exist", async () => {
            // Arrange
            findById.mockResolvedValue(null);

            // Act
            const sectionId = await getFirstSectionId(publicationFormId);

            // Assert
            expect(sectionId).toBeNull();
            expect(getFormSchemaMock).not.toHaveBeenCalled();
        });

        it("returns null when the form has no visible sections", async () => {
            // Arrange
            findById.mockResolvedValue(formView());
            getFormSchemaMock.mockResolvedValue({
                formKey,
                providerVersion,
                sections: [],
            } as unknown as PublicationFormSchema);

            // Act
            const sectionId = await getFirstSectionId(publicationFormId);

            // Assert
            expect(getFormSchemaMock).toHaveBeenCalledWith(
                formKey,
                providerVersion,
            );
            expect(sectionId).toBeNull();
        });
    });
});
