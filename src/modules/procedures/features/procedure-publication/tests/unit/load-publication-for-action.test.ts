import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";

const { findLinkByIdMock, getProcedureMock } = vi.hoisted(() => ({
    findLinkByIdMock: vi.fn(),
    getProcedureMock: vi.fn(),
}));

vi.mock(
    "../../infrastructure/procedure-publication-read-only-repository",
    () => ({
        procedurePublicationReadOnlyRepository: { findById: findLinkByIdMock },
    }),
);
vi.mock("../../../procedure", () => ({ getProcedure: getProcedureMock }));

const { loadPublicationForAction } = await import(
    "../../application/load-publication-for-action"
);

const procedurePublicationId = createUuid();
const procedureId = createUuid();
const publicationFormId = createUuid();
const procedure = { id: procedureId };
const link = {
    procedureId,
    publicationFormId,
    kind: ProcedurePublicationKind.ConcessionNotice,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("loadPublicationForAction", () => {
    describe("success", () => {
        it("returns null when the publication link does not exist", async () => {
            // Arrange
            findLinkByIdMock.mockResolvedValue(null);

            // Act
            const target = await loadPublicationForAction(
                procedurePublicationId,
            );

            // Assert
            expect(target).toBeNull();
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns null when the linked procedure no longer exists", async () => {
            // Arrange
            findLinkByIdMock.mockResolvedValue(link);
            getProcedureMock.mockResolvedValue(null);

            // Act
            const target = await loadPublicationForAction(
                procedurePublicationId,
            );

            // Assert
            expect(getProcedureMock).toHaveBeenCalledWith(procedureId);
            expect(target).toBeNull();
        });

        it("returns the procedure with the publication form and kind of the link", async () => {
            // Arrange
            findLinkByIdMock.mockResolvedValue(link);
            getProcedureMock.mockResolvedValue(procedure);

            // Act
            const target = await loadPublicationForAction(
                procedurePublicationId,
            );

            // Assert
            expect(findLinkByIdMock).toHaveBeenCalledWith(
                procedurePublicationId,
            );
            expect(target).toEqual({
                procedure,
                publicationFormId,
                kind: ProcedurePublicationKind.ConcessionNotice,
            });
        });
    });
});
