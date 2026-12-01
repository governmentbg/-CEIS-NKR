import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../procedure", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../procedure")>()),
    getProcedure: vi.fn(),
    getProcedureAmendmentView: vi.fn(),
}));
vi.mock("../../../termination-decision", () => ({
    getTerminationDecisionByProcedureId: vi.fn(),
}));
vi.mock("../../../concessionaire-selection-decision", () => ({
    getConcessionaireSelectionDecisions: vi.fn(),
}));
vi.mock("../../../procedure-complaint", () => ({
    getProcedureComplaintsSummary: vi.fn(),
}));

import { getConcessionaireSelectionDecisions } from "../../../concessionaire-selection-decision";
import { getProcedure, getProcedureAmendmentView } from "../../../procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { getProcedureComplaintsSummary } from "../../../procedure-complaint";
import { getTerminationDecisionByProcedureId } from "../../../termination-decision";
import { getProcedureManagementView } from "../../application/get-procedure-management-view/get-procedure-management-view";

const getProcedureMock = vi.mocked(getProcedure);
const getAmendmentViewMock = vi.mocked(getProcedureAmendmentView);
const getTerminationDecisionMock = vi.mocked(
    getTerminationDecisionByProcedureId,
);
const getSelectionDecisionsMock = vi.mocked(
    getConcessionaireSelectionDecisions,
);
const getComplaintsSummaryMock = vi.mocked(getProcedureComplaintsSummary);

const procedureId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const concedentOrganizationId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
const procedure = {
    id: procedureId,
    concedentOrganizationId,
    status: ProcedureStatus.Open,
    isAmendment: false,
    submissionDeadline: new Date("2026-12-01T10:00:00.000Z"),
} as never;

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-14T10:00:00.000Z"));
    getProcedureMock.mockResolvedValue(procedure);
    getAmendmentViewMock.mockResolvedValue({ kind: "none" } as never);
    getTerminationDecisionMock.mockResolvedValue(null as never);
    getSelectionDecisionsMock.mockResolvedValue([] as never);
    getComplaintsSummaryMock.mockResolvedValue({
        hasLiveComplaint: false,
        suspensionHolderComplaintId: null,
    } as never);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("getProcedureManagementView", () => {
    describe("success", () => {
        it("builds the management view of a procedure that has no amendment", async () => {
            // Act
            const view = await getProcedureManagementView(procedureId);

            // Assert
            expect(getAmendmentViewMock).toHaveBeenCalledWith(procedureId);
            expect(view).toMatchObject({
                procedureId,
                concedentOrganizationId,
            });
            expect(view?.cards).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ kind: "amendment" }),
                ]),
            );
        });

        it("returns null when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const view = await getProcedureManagementView(procedureId);

            // Assert
            expect(view).toBeNull();
            expect(getAmendmentViewMock).not.toHaveBeenCalled();
        });
    });
});
