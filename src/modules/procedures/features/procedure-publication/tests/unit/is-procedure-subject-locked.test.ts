import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { TedPublicationFormKey } from "@/building-blocks/publication-forms-shared/domain";
import { isProcedureSubjectLockedByOpeningNotice } from "../../application/is-procedure-subject-locked";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";

let findByProcedureIdAndKindMock: MockInstance<
    typeof procedurePublicationReadOnlyRepository.findByProcedureIdAndKind
>;

const procedureId = createUuid();
const openingNotice = {
    publicationFormId: createUuid(),
    formKey: TedPublicationFormKey.ConcessionNotice,
    kind: ProcedurePublicationKind.ConcessionNotice,
};

beforeEach(() => {
    findByProcedureIdAndKindMock = vi
        .spyOn(
            procedurePublicationReadOnlyRepository,
            "findByProcedureIdAndKind",
        )
        .mockResolvedValue(null);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("isProcedureSubjectLockedByOpeningNotice", () => {
    describe("success", () => {
        it("returns false below the threshold without reading the publications", async () => {
            // Arrange
            const procedure = {
                id: procedureId,
                isAboveEuropeanThreshold: false,
                isAmendment: false,
            };

            // Act
            const isLocked =
                await isProcedureSubjectLockedByOpeningNotice(procedure);

            // Assert
            expect(isLocked).toBe(false);
            expect(findByProcedureIdAndKindMock).not.toHaveBeenCalled();
        });

        it("returns true for an amendment above the threshold without reading the publications", async () => {
            // Arrange
            const procedure = {
                id: procedureId,
                isAboveEuropeanThreshold: true,
                isAmendment: true,
            };

            // Act
            const isLocked =
                await isProcedureSubjectLockedByOpeningNotice(procedure);

            // Assert
            expect(isLocked).toBe(true);
            expect(findByProcedureIdAndKindMock).not.toHaveBeenCalled();
        });

        it("returns true above the threshold once an opening notice row exists", async () => {
            // Arrange
            const procedure = {
                id: procedureId,
                isAboveEuropeanThreshold: true,
                isAmendment: false,
            };
            findByProcedureIdAndKindMock.mockResolvedValue(openingNotice);

            // Act
            const isLocked =
                await isProcedureSubjectLockedByOpeningNotice(procedure);

            // Assert
            expect(isLocked).toBe(true);
            expect(findByProcedureIdAndKindMock).toHaveBeenCalledWith(
                procedureId,
                ProcedurePublicationKind.ConcessionNotice,
            );
        });

        it("returns false above the threshold while no opening notice row exists", async () => {
            // Arrange
            const procedure = {
                id: procedureId,
                isAboveEuropeanThreshold: true,
                isAmendment: false,
            };

            // Act
            const isLocked =
                await isProcedureSubjectLockedByOpeningNotice(procedure);

            // Assert
            expect(isLocked).toBe(false);
            expect(findByProcedureIdAndKindMock).toHaveBeenCalledWith(
                procedureId,
                ProcedurePublicationKind.ConcessionNotice,
            );
        });
    });
});
