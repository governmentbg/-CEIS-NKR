import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { documentService } from "@/building-blocks/document";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { getProcedureBatchView } from "../../application/get-procedure-batch-view/get-procedure-batch-view";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const batchId = "019ee082-2000-7000-a92b-02af505a2bb6";
const closingDocumentId = "019ee082-3000-7000-a92b-03af505a2bb6";
const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";

let canManageProcedureBatchMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedureBatch
>;
let findNameAndScopeByIdMock: MockInstance<
    typeof documentService.findNameAndScopeById
>;
let findViewByProcedureIdMock: MockInstance<
    typeof procedureBatchReadOnlyRepository.findViewByProcedureId
>;

function buildBatchRow(overrides: Record<string, unknown> = {}) {
    return {
        id: batchId,
        publicationNumber: "2026-0042",
        concedentOrganizationId,
        status: "CLOSED",
        closedOn: new Date("2026-06-30T00:00:00.000Z"),
        closingDocumentId,
        procedures: [{ id: procedureId, status: ProcedureStatus.Completed }],
        ...overrides,
    };
}

beforeEach(() => {
    canManageProcedureBatchMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedureBatch")
        .mockResolvedValue(undefined as never);
    findNameAndScopeByIdMock = vi.spyOn(
        documentService,
        "findNameAndScopeById",
    );
    findViewByProcedureIdMock = vi.spyOn(
        procedureBatchReadOnlyRepository,
        "findViewByProcedureId",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getProcedureBatchView", () => {
    describe("success", () => {
        it("returns the batch with its named closing document when every procedure has ended", async () => {
            // Arrange
            findViewByProcedureIdMock.mockResolvedValue(
                buildBatchRow() as never,
            );
            findNameAndScopeByIdMock.mockResolvedValue({
                name: "closing.pdf",
            } as never);

            // Act
            const view = await getProcedureBatchView(procedureId);

            // Assert
            expect(canManageProcedureBatchMock).toHaveBeenCalledWith(batchId);
            expect(findNameAndScopeByIdMock).toHaveBeenCalledWith(
                closingDocumentId,
            );
            expect(view).toEqual(
                expect.objectContaining({
                    id: batchId,
                    closingDocument: {
                        id: closingDocumentId,
                        name: "closing.pdf",
                    },
                    isClosable: true,
                }),
            );
        });

        it("reports no closing document when the stored document can no longer be found", async () => {
            // Arrange
            findViewByProcedureIdMock.mockResolvedValue(
                buildBatchRow() as never,
            );
            findNameAndScopeByIdMock.mockResolvedValue(null);

            // Act
            const view = await getProcedureBatchView(procedureId);

            // Assert
            expect(view?.closingDocument).toBeNull();
        });

        it("reports no closing document and looks none up for a batch without one", async () => {
            // Arrange
            findViewByProcedureIdMock.mockResolvedValue(
                buildBatchRow({ closingDocumentId: null }) as never,
            );

            // Act
            const view = await getProcedureBatchView(procedureId);

            // Assert
            expect(view?.closingDocument).toBeNull();
            expect(findNameAndScopeByIdMock).not.toHaveBeenCalled();
        });

        it("returns null when the procedure belongs to no batch", async () => {
            // Arrange
            findViewByProcedureIdMock.mockResolvedValue(null);

            // Act
            const view = await getProcedureBatchView(procedureId);

            // Assert
            expect(view).toBeNull();
            expect(canManageProcedureBatchMock).not.toHaveBeenCalled();
        });
    });
});
