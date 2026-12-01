import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";

const {
    prepareLogMock,
    writeLogMock,
    findByIdForUpdateMock,
    ensureAwaitingMock,
    stampStateGazetteIssueMock,
    confirmPublicationMock,
    recordStateGazetteIssueMock,
} = vi.hoisted(() => ({
    prepareLogMock: vi.fn(),
    writeLogMock: vi.fn(),
    findByIdForUpdateMock: vi.fn(),
    ensureAwaitingMock: vi.fn(),
    stampStateGazetteIssueMock: vi.fn(),
    confirmPublicationMock: vi.fn(),
    recordStateGazetteIssueMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { procedure: "procedure" },
    applicationLogOperationType: {
        confirmProcedureGazettePublication: "confirm",
    },
    prepareCurrentUserOperationLog: prepareLogMock,
}));
vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransactionForResult: <T>(work: () => Promise<T>) => work(),
    }),
);
vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findByIdForUpdate: findByIdForUpdateMock,
        stampStateGazetteIssue: stampStateGazetteIssueMock,
    },
}));
vi.mock("../../application/ensure-awaiting-publication-confirmation", () => ({
    ensureAwaitingPublicationConfirmation: ensureAwaitingMock,
}));
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: { confirmPublication: confirmPublicationMock },
    }),
);

const { confirmProcedureGazettePublication } = await import(
    "../../application/confirm-procedure-gazette-publication/confirm-procedure-gazette-publication"
);

const procedurePublicationId = createUuid();
const procedureId = createUuid();
const publicationFormId = createUuid();
const procedure = {
    id: procedureId,
    status: "awaiting_publication",
} as unknown as Procedure;
const command = {
    procedurePublicationId,
    procedure,
    stateGazetteIssueNumber: "42",
    stateGazetteIssueDate: new Date("2026-10-10T00:00:00.000Z"),
};

function lockedPublication() {
    return {
        publicationFormId,
        procedureId,
        stateGazetteIssueNumber: command.stateGazetteIssueNumber,
        recordStateGazetteIssue: recordStateGazetteIssueMock,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    prepareLogMock.mockResolvedValue(writeLogMock);
    findByIdForUpdateMock.mockResolvedValue(lockedPublication());
    ensureAwaitingMock.mockReturnValue(success());
    recordStateGazetteIssueMock.mockReturnValue(success());
    confirmPublicationMock.mockResolvedValue(success());
});

describe("confirmProcedureGazettePublication", () => {
    describe("failure", () => {
        it("reports a publication that no longer exists", async () => {
            // Arrange
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await confirmProcedureGazettePublication(command);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(stampStateGazetteIssueMock).not.toHaveBeenCalled();
        });

        it("returns the form confirmation failure without logging the confirmation", async () => {
            // Arrange
            const confirmFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            confirmPublicationMock.mockResolvedValue(confirmFailure);

            // Act
            const result = await confirmProcedureGazettePublication(command);

            // Assert
            expect(result).toBe(confirmFailure);
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("records the gazette issue, stamps it, confirms the form and logs the confirmation", async () => {
            // Arrange
            const publication = lockedPublication();
            findByIdForUpdateMock.mockResolvedValue(publication);

            // Act
            const result = await confirmProcedureGazettePublication(command);

            // Assert
            expectSuccessResult(result);
            expect(ensureAwaitingMock).toHaveBeenCalledWith(
                publication,
                procedure.status,
            );
            expect(recordStateGazetteIssueMock).toHaveBeenCalledWith({
                stateGazetteIssueNumber: command.stateGazetteIssueNumber,
                stateGazetteIssueDate: command.stateGazetteIssueDate,
            });
            expect(stampStateGazetteIssueMock).toHaveBeenCalledWith(
                publication,
            );
            expect(confirmPublicationMock).toHaveBeenCalledWith(
                publicationFormId,
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                procedurePublicationId,
                stateGazetteIssueNumber: command.stateGazetteIssueNumber,
            });
        });
    });
});
