import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";
import { getPubliclyVisibleProcedure } from "../../application/get-publicly-visible-procedure/get-publicly-visible-procedure";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

let findPubliclyVisibleByIdMock: MockInstance<
    typeof procedureReadOnlyRepository.findPubliclyVisibleById
>;

beforeEach(() => {
    findPubliclyVisibleByIdMock = vi.spyOn(
        procedureReadOnlyRepository,
        "findPubliclyVisibleById",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getPubliclyVisibleProcedure", () => {
    describe("success", () => {
        it("returns the publicly visible procedure read by its id", async () => {
            // Arrange
            const dto = { id: procedureId, concessionName: "Плажна концесия" };
            findPubliclyVisibleByIdMock.mockResolvedValue(dto as never);

            // Act
            const result = await getPubliclyVisibleProcedure(procedureId);

            // Assert
            expect(findPubliclyVisibleByIdMock).toHaveBeenCalledWith(
                procedureId,
            );
            expect(result).toBe(dto);
        });
    });
});
