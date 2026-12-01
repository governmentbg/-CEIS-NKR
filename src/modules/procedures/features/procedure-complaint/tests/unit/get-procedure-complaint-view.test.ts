import { beforeEach, describe, expect, it, vi } from "vitest";

const { findDetailViewMock } = vi.hoisted(() => ({
    findDetailViewMock: vi.fn(),
}));

vi.mock(
    "../../infrastructure/procedure-complaint-read-only-repository",
    () => ({
        procedureComplaintReadOnlyRepository: {
            findDetailView: findDetailViewMock,
        },
    }),
);

import { getProcedureComplaintView } from "../../application/get-procedure-complaint-view/get-procedure-complaint-view";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc1";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getProcedureComplaintView", () => {
    describe("success", () => {
        it("returns the complaint detail the repository finds within the procedure", async () => {
            // Arrange
            const detailView = { id: procedureComplaintId, procedureId };
            findDetailViewMock.mockResolvedValue(detailView);
            const input = { procedureId, procedureComplaintId };

            // Act
            const view = await getProcedureComplaintView(input);

            // Assert
            expect(view).toBe(detailView);
            expect(findDetailViewMock).toHaveBeenCalledWith(input);
        });

        it("returns null when the complaint does not belong to the procedure", async () => {
            // Arrange
            findDetailViewMock.mockResolvedValue(null);

            // Act
            const view = await getProcedureComplaintView({
                procedureId,
                procedureComplaintId,
            });

            // Assert
            expect(view).toBeNull();
        });
    });
});
