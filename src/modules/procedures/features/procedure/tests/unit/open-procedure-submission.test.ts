import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import { publicationNumberSequenceRepository } from "@/building-blocks/infrastructure/publication-numbering";
import * as core from "@/modules/core/contract";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { openProcedureSubmission } from "../../application/open-procedure-submission/open-procedure-submission";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureBatchRepository } from "../../infrastructure/procedure-batch-repository";
import { procedureRepository } from "../../infrastructure/procedure-repository";

let getConcedentMock: MockInstance<
    typeof core.getConcedentOrganizationNameAndType
>;
let nextSequenceValueMock: MockInstance<
    typeof publicationNumberSequenceRepository.nextValue
>;
let findProcedureMock: MockInstance<
    typeof procedureRepository.findByIdForUpdate
>;
let updateProcedureMock: MockInstance<typeof procedureRepository.update>;
let createBatchMock: MockInstance<typeof procedureBatchRepository.create>;
let findBatchMock: MockInstance<typeof procedureBatchRepository.findById>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const batchId = "019ee082-2000-7000-a92b-02af505a2bb6";
const publishedAt = new Date("2026-05-01T09:00:00.000Z");

const openMock = vi.fn();

function buildProcedure(overrides: Record<string, unknown> = {}) {
    return {
        id: procedureId,
        status: ProcedureStatus.PendingPublication,
        concedentOrganizationId,
        requiresBatch: true,
        batchId: null,
        isJointProcedure: false,
        concessionSubjectType: ConcessionSubjectType.Construction,
        isAboveEuropeanThreshold: false,
        open: openMock,
        ...overrides,
    } as never;
}

beforeEach(() => {
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    getConcedentMock = vi
        .spyOn(core, "getConcedentOrganizationNameAndType")
        .mockResolvedValue({
            organizationName: "Municipality",
            concedentName: "Municipality",
            concedentType: "municipal",
        } as never);
    nextSequenceValueMock = vi
        .spyOn(publicationNumberSequenceRepository, "nextValue")
        .mockResolvedValue(7 as never);
    findProcedureMock = vi
        .spyOn(procedureRepository, "findByIdForUpdate")
        .mockResolvedValue(buildProcedure() as never);
    updateProcedureMock = vi
        .spyOn(procedureRepository, "update")
        .mockResolvedValue(undefined as never);
    createBatchMock = vi
        .spyOn(procedureBatchRepository, "create")
        .mockResolvedValue(undefined as never);
    findBatchMock = vi
        .spyOn(procedureBatchRepository, "findById")
        .mockResolvedValue(undefined as never);
    openMock.mockReturnValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("openProcedureSubmission", () => {
    describe("success", () => {
        it("opens a new registry file for an original procedure and opens its submission in it", async () => {
            // Arrange
            const expectedPublicationNumber = "1217-7/01.05.2026";

            // Act
            const result = await openProcedureSubmission(
                procedureId,
                publishedAt,
            );

            // Assert
            expectSuccessResult(result);
            const createdBatch = createBatchMock.mock.calls[0]?.[0];
            expect(createBatchMock).toHaveBeenCalledTimes(1);
            expect(createdBatch?.publicationNumber).toBe(
                expectedPublicationNumber,
            );
            expect(createdBatch?.concedentOrganizationId).toBe(
                concedentOrganizationId,
            );
            expect(nextSequenceValueMock).toHaveBeenCalledTimes(1);
            expect(openMock).toHaveBeenCalledWith({
                batchId: createdBatch?.id,
            });
            expect(updateProcedureMock).toHaveBeenCalledTimes(1);
        });

        it("opens the submission in the open registry file of a repeat procedure without allocating one", async () => {
            // Arrange
            findProcedureMock.mockResolvedValue(
                buildProcedure({ requiresBatch: false, batchId }),
            );
            findBatchMock.mockResolvedValue({
                id: batchId,
                isOpen: true,
            } as never);

            // Act
            const result = await openProcedureSubmission(
                procedureId,
                publishedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(findBatchMock).toHaveBeenCalledWith(batchId);
            expect(nextSequenceValueMock).not.toHaveBeenCalled();
            expect(createBatchMock).not.toHaveBeenCalled();
            expect(openMock).toHaveBeenCalledWith({ batchId: null });
        });

        it("leaves an already open procedure untouched", async () => {
            // Arrange
            findProcedureMock.mockResolvedValue(
                buildProcedure({ status: ProcedureStatus.Open }),
            );

            // Act
            const result = await openProcedureSubmission(
                procedureId,
                publishedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(updateProcedureMock).not.toHaveBeenCalled();
            expect(nextSequenceValueMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the procedure does not exist", async () => {
            // Arrange
            findProcedureMock.mockResolvedValue(null);

            // Act
            const result = await openProcedureSubmission(
                procedureId,
                publishedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(updateProcedureMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the concedent organization is unknown", async () => {
            // Arrange
            getConcedentMock.mockResolvedValue(null);

            // Act
            const result = await openProcedureSubmission(
                procedureId,
                publishedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(nextSequenceValueMock).not.toHaveBeenCalled();
        });

        it("returns the failure of opening the registry file without opening the procedure", async () => {
            // Arrange
            getConcedentMock.mockResolvedValue({
                organizationName: "Unmapped",
                concedentName: "Unmapped",
                concedentType: "unmapped",
            } as never);

            // Act
            const result = await openProcedureSubmission(
                procedureId,
                publishedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(createBatchMock).not.toHaveBeenCalled();
            expect(openMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when a repeat procedure names no registry file", async () => {
            // Arrange
            findProcedureMock.mockResolvedValue(
                buildProcedure({ requiresBatch: false, batchId: null }),
            );

            // Act
            const result = await openProcedureSubmission(
                procedureId,
                publishedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(openMock).not.toHaveBeenCalled();
        });

        it("refuses to open a repeat procedure whose registry file is closed", async () => {
            // Arrange
            findProcedureMock.mockResolvedValue(
                buildProcedure({ requiresBatch: false, batchId }),
            );
            findBatchMock.mockResolvedValue({
                id: batchId,
                isOpen: false,
            } as never);

            // Act
            const result = await openProcedureSubmission(
                procedureId,
                publishedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(openMock).not.toHaveBeenCalled();
        });
    });
});
