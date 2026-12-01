import { beforeEach, describe, expect, it, vi } from "vitest";

const { findByProcedureIdMock } = vi.hoisted(() => ({
    findByProcedureIdMock: vi.fn(),
}));

vi.mock(
    "../../infrastructure/procedure-complaint-read-only-repository",
    () => ({
        procedureComplaintReadOnlyRepository: {
            findByProcedureId: findByProcedureIdMock,
        },
    }),
);

import { getProcedureComplaints } from "../../application/get-procedure-complaints/get-procedure-complaints";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getProcedureComplaints", () => {
    describe("success", () => {
        it("lists the complaints the repository finds for the procedure", async () => {
            // Arrange
            const complaints = [{ id: "019ee082-1de6-7000-a92b-01af505a2bc1" }];
            findByProcedureIdMock.mockResolvedValue(complaints);

            // Act
            const result = await getProcedureComplaints(procedureId);

            // Assert
            expect(result).toBe(complaints);
            expect(findByProcedureIdMock).toHaveBeenCalledWith(procedureId);
        });
    });
});
