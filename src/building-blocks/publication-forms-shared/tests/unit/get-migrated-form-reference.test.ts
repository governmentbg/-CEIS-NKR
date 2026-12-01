import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { getMigratedFormReference } from "../../application/publication/get-migrated-form-reference";
import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";

const publicationFormId = "0195f3a2-6c1e-7a4b-9c2d-3e4f5a6b7c8d";

let isMigratedByIdSpy: MockInstance<
    typeof publicationFormReadOnlyRepository.isMigratedById
>;

beforeEach(() => {
    isMigratedByIdSpy = vi.spyOn(
        publicationFormReadOnlyRepository,
        "isMigratedById",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getMigratedFormReference", () => {
    describe("success", () => {
        it("returns the form's own id for a migrated form", async () => {
            // Arrange
            isMigratedByIdSpy.mockResolvedValue(true);

            // Act
            const reference = await getMigratedFormReference(publicationFormId);

            // Assert
            expect(isMigratedByIdSpy).toHaveBeenCalledWith(publicationFormId);
            expect(reference).toBe(publicationFormId);
        });

        it("returns null for a form that was not migrated", async () => {
            // Arrange
            isMigratedByIdSpy.mockResolvedValue(false);

            // Act
            const reference = await getMigratedFormReference(publicationFormId);

            // Assert
            expect(reference).toBeNull();
        });
    });
});
