import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { expectSuccessResult } from "@/tests/default-assertions";
import { Procedure } from "../../../procedure/domain/procedure";
import { getProcedureOfficialId } from "../../application/get-procedure-official-id/get-procedure-official-id";

const { getProcedureBasicDataMock } = vi.hoisted(() => ({
    getProcedureBasicDataMock: vi.fn(),
}));

vi.mock("../../../procedure", () => ({
    getProcedureBasicData: getProcedureBasicDataMock,
}));

function buildProcedure(): Procedure {
    const createResult = Procedure.create({
        concedentOrganizationId: createUuid(),
        concessionName: "Концесия за морски плаж",
        isAboveEuropeanThreshold: true,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
    });
    expectSuccessResult(createResult);

    return createResult.value.procedure;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getProcedureOfficialId", () => {
    describe("success", () => {
        it("returns the publication number of the procedure that owns the publications", async () => {
            // Arrange
            const procedure = buildProcedure();
            const publicationNumber = "00042-2026-0001";
            getProcedureBasicDataMock.mockResolvedValue({ publicationNumber });

            // Act
            const officialId = await getProcedureOfficialId(procedure);

            // Assert
            expect(officialId).toBe(publicationNumber);
            expect(getProcedureBasicDataMock).toHaveBeenCalledWith(
                procedure.publicationOwningProcedureId,
            );
        });

        it("returns null when the publication owner's basic data is missing", async () => {
            // Arrange
            const procedure = buildProcedure();
            getProcedureBasicDataMock.mockResolvedValue(null);

            // Act
            const officialId = await getProcedureOfficialId(procedure);

            // Assert
            expect(officialId).toBeNull();
        });
    });
});
