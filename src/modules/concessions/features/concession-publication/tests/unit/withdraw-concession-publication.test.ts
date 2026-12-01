import { beforeEach, describe, expect, it, vi } from "vitest";

import { failure, failureKind, success } from "@/building-blocks/domain/result";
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
    withdrawPublicationMock,
    awaitsPublicationConfirmationMock,
    returnConcessionToDraftMock,
} = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
    prepareCurrentUserOperationLogMock: vi.fn(),
    findByIdForUpdateMock: vi.fn(),
    withdrawPublicationMock: vi.fn(),
    awaitsPublicationConfirmationMock: vi.fn(),
    returnConcessionToDraftMock: vi.fn(),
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
        withdrawPublication: withdrawPublicationMock,
    },
}));

vi.mock("@/modules/concessions/features/concession", async (original) => ({
    ...(await original<
        typeof import("@/modules/concessions/features/concession")
    >()),
    returnConcessionToDraft: returnConcessionToDraftMock,
}));

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findByIdForUpdate: findByIdForUpdateMock,
    },
}));

const { withdrawConcessionPublication } = await import(
    "../../application/withdraw-concession-publication/withdraw-concession-publication"
);

function awaitingPublication() {
    return buildConcessionPublication({
        status: ConcessionPublicationStatus.Submitted,
    });
}

const pendingConcession = buildConcession({
    status: ConcessionStatus.PendingPublication,
});

beforeEach(() => {
    vi.clearAllMocks();
    prepareCurrentUserOperationLogMock.mockResolvedValue(writeLogMock);
    awaitsPublicationConfirmationMock.mockReturnValue(true);
});

describe("withdrawConcessionPublication", () => {
    describe("success", () => {
        it("withdraws the locked notice's form, returns the concession to draft and logs the withdrawal", async () => {
            // Arrange
            const concessionPublication = awaitingPublication();
            findByIdForUpdateMock.mockResolvedValue(concessionPublication);
            withdrawPublicationMock.mockResolvedValue(success());
            returnConcessionToDraftMock.mockResolvedValue(success());

            // Act
            const result = await withdrawConcessionPublication({
                concessionPublication,
                concession: pendingConcession,
            });

            // Assert
            expectSuccessResult(result);
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(
                concessionPublication.id,
            );
            expect(withdrawPublicationMock).toHaveBeenCalledWith(
                concessionPublication.publicationFormId,
            );
            expect(returnConcessionToDraftMock).toHaveBeenCalledWith(
                concessionPublication.concessionId,
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                concessionId: concessionPublication.concessionId,
                concessionPublicationId: concessionPublication.id,
            });
        });
    });

    describe("failure", () => {
        it("reports the notice as not awaiting confirmation when it no longer exists under its lock", async () => {
            // Arrange
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await withdrawConcessionPublication({
                concessionPublication: awaitingPublication(),
                concession: pendingConcession,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(withdrawPublicationMock).not.toHaveBeenCalled();
            expect(returnConcessionToDraftMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("reports the notice as not awaiting confirmation when it moved on while waiting for the lock", async () => {
            // Arrange
            const concessionPublication = awaitingPublication();
            findByIdForUpdateMock.mockResolvedValue(
                buildConcessionPublication({
                    id: concessionPublication.id,
                    status: ConcessionPublicationStatus.Published,
                }),
            );

            // Act
            const result = await withdrawConcessionPublication({
                concessionPublication,
                concession: pendingConcession,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(withdrawPublicationMock).not.toHaveBeenCalled();
            expect(returnConcessionToDraftMock).not.toHaveBeenCalled();
        });

        it("returns the form withdrawal failure without returning the concession to draft", async () => {
            // Arrange
            const concessionPublication = awaitingPublication();
            findByIdForUpdateMock.mockResolvedValue(concessionPublication);
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "publication.withdraw.blocked",
            });
            withdrawPublicationMock.mockResolvedValue(rejected);

            // Act
            const result = await withdrawConcessionPublication({
                concessionPublication,
                concession: pendingConcession,
            });

            // Assert
            expect(result).toBe(rejected);
            expect(returnConcessionToDraftMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
