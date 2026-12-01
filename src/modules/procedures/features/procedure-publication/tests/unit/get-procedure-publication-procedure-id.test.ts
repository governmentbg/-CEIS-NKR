import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { findLinkByIdMock } = vi.hoisted(() => ({ findLinkByIdMock: vi.fn() }));

vi.mock(
    "../../infrastructure/procedure-publication-read-only-repository",
    () => ({
        procedurePublicationReadOnlyRepository: { findById: findLinkByIdMock },
    }),
);

const { getProcedurePublicationProcedureId } = await import(
    "../../application/get-procedure-publication-procedure-id/get-procedure-publication-procedure-id"
);

const procedurePublicationId = createUuid();
const procedureId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getProcedurePublicationProcedureId", () => {
    describe("success", () => {
        it("returns the procedure id of the publication link", async () => {
            // Arrange
            findLinkByIdMock.mockResolvedValue({ procedureId });

            // Act
            const id = await getProcedurePublicationProcedureId(
                procedurePublicationId,
            );

            // Assert
            expect(findLinkByIdMock).toHaveBeenCalledWith(
                procedurePublicationId,
            );
            expect(id).toBe(procedureId);
        });

        it("returns null when the publication link does not exist", async () => {
            // Arrange
            findLinkByIdMock.mockResolvedValue(null);

            // Act
            const id = await getProcedurePublicationProcedureId(
                procedurePublicationId,
            );

            // Assert
            expect(id).toBeNull();
        });
    });
});
