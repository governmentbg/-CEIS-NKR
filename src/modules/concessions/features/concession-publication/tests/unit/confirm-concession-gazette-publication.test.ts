import { beforeEach, describe, expect, it, vi } from "vitest";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import {
    buildConcession,
    buildConcessionPublication,
} from "./concession-publication-fixtures";

const {
    writeLogMock,
    prepareCurrentUserOperationLogMock,
    findByIdForUpdateMock,
    stampStateGazetteIssueMock,
    confirmPublicationMock,
    awaitsPublicationConfirmationMock,
} = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
    prepareCurrentUserOperationLogMock: vi.fn(),
    findByIdForUpdateMock: vi.fn(),
    stampStateGazetteIssueMock: vi.fn(),
    confirmPublicationMock: vi.fn(),
    awaitsPublicationConfirmationMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (original) => ({
    ...(await original<typeof import("@/building-blocks/application-log")>()),
    prepareCurrentUserOperationLog: prepareCurrentUserOperationLogMock,
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransactionForResult: (operation: () => unknown) => operation(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("@/building-blocks/publication-forms-shared", () => ({
    publicationFormService: {
        awaitsPublicationConfirmation: awaitsPublicationConfirmationMock,
        confirmPublication: confirmPublicationMock,
    },
}));

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findByIdForUpdate: findByIdForUpdateMock,
        stampStateGazetteIssue: stampStateGazetteIssueMock,
    },
}));

const { confirmConcessionGazettePublication } = await import(
    "../../application/confirm-concession-gazette-publication/confirm-concession-gazette-publication"
);

const stateGazetteIssueNumber = "42";
const stateGazetteIssueDate = new Date("2026-03-19T00:00:00.000Z");

function awaitingPublication() {
    return buildConcessionPublication({
        status: ConcessionPublicationStatus.Submitted,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    prepareCurrentUserOperationLogMock.mockResolvedValue(writeLogMock);
    awaitsPublicationConfirmationMock.mockReturnValue(true);
});

describe("confirmConcessionGazettePublication", () => {
    describe("success", () => {
        it("stamps the gazette issue on the locked notice, confirms the form and logs the confirmation", async () => {
            // Arrange
            const concession = buildConcession({
                status: ConcessionStatus.PendingPublication,
            });
            const concessionPublication = awaitingPublication();
            findByIdForUpdateMock.mockResolvedValue(concessionPublication);
            confirmPublicationMock.mockResolvedValue(success());

            // Act
            const result = await confirmConcessionGazettePublication({
                concessionPublication,
                concession,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(
                concessionPublication.id,
            );
            expect(stampStateGazetteIssueMock).toHaveBeenCalledWith(
                concessionPublication,
            );
            expect(concessionPublication.stateGazetteIssueNumber).toBe(
                stateGazetteIssueNumber,
            );
            expect(concessionPublication.stateGazetteIssueDate).toEqual(
                stateGazetteIssueDate,
            );
            expect(confirmPublicationMock).toHaveBeenCalledWith(
                concessionPublication.publicationFormId,
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                concessionId: concession.id,
                concessionPublicationId: concessionPublication.id,
                stateGazetteIssueNumber,
            });
        });
    });

    describe("failure", () => {
        it("reports the notice as not awaiting confirmation when it no longer exists under its lock", async () => {
            // Arrange
            const concession = buildConcession({
                status: ConcessionStatus.PendingPublication,
            });
            const concessionPublication = awaitingPublication();
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await confirmConcessionGazettePublication({
                concessionPublication,
                concession,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(stampStateGazetteIssueMock).not.toHaveBeenCalled();
            expect(confirmPublicationMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("reports the notice as not awaiting confirmation when it moved on while waiting for the lock", async () => {
            // Arrange
            const concession = buildConcession({
                status: ConcessionStatus.PendingPublication,
            });
            const concessionPublication = awaitingPublication();
            findByIdForUpdateMock.mockResolvedValue(
                buildConcessionPublication({
                    id: concessionPublication.id,
                    status: ConcessionPublicationStatus.Published,
                }),
            );

            // Act
            const result = await confirmConcessionGazettePublication({
                concessionPublication,
                concession,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(stampStateGazetteIssueMock).not.toHaveBeenCalled();
            expect(confirmPublicationMock).not.toHaveBeenCalled();
        });
    });
});
