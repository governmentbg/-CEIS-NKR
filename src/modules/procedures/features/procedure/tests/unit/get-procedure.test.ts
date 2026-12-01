import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { getProcedure } from "../../application/get-procedure/get-procedure";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

let findByIdMock: MockInstance<typeof procedureRepository.findById>;

beforeEach(() => {
    findByIdMock = vi.spyOn(procedureRepository, "findById");
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getProcedure", () => {
    describe("success", () => {
        it("returns the procedure when it is not deleted", async () => {
            // Arrange
            const procedure = {
                id: procedureId,
                status: ProcedureStatus.Draft,
            };
            findByIdMock.mockResolvedValue(procedure as never);

            // Act
            const result = await getProcedure(procedureId);

            // Assert
            expect(result).toBe(procedure);
        });

        it("hides a soft-deleted procedure", async () => {
            // Arrange
            findByIdMock.mockResolvedValue({
                id: procedureId,
                status: ProcedureStatus.Deleted,
            } as never);

            // Act
            const result = await getProcedure(procedureId);

            // Assert
            expect(result).toBeNull();
        });
    });
});
