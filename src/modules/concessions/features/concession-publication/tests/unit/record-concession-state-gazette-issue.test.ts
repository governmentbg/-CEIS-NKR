import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import * as applicationLog from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { recordConcessionStateGazetteIssue } from "../../application/record-concession-state-gazette-issue/record-concession-state-gazette-issue";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import { buildConcessionPublication } from "./concession-publication-fixtures";

const writeLogMock = vi.fn();
let findByIdForUpdateMock: MockInstance<
    typeof concessionPublicationRepository.findByIdForUpdate
>;
let stampStateGazetteIssueMock: MockInstance<
    typeof concessionPublicationRepository.stampStateGazetteIssue
>;

const stateGazetteIssueNumber = "бр. 84 от 2026 г.";
const stateGazetteIssueDate = new Date("2026-10-14T00:00:00.000Z");

function deferredPublication() {
    return buildConcessionPublication({
        status: ConcessionPublicationStatus.Published,
        stateGazetteIssueDeferredAt: new Date("2026-10-10T08:00:00.000Z"),
    });
}

beforeEach(() => {
    writeLogMock.mockReset();
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(writeLogMock);
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    findByIdForUpdateMock = vi.spyOn(
        concessionPublicationRepository,
        "findByIdForUpdate",
    );
    stampStateGazetteIssueMock = vi
        .spyOn(concessionPublicationRepository, "stampStateGazetteIssue")
        .mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("recordConcessionStateGazetteIssue", () => {
    describe("success", () => {
        it("stamps the issue on the locked notice and logs it", async () => {
            // Arrange
            const concessionPublication = deferredPublication();
            findByIdForUpdateMock.mockResolvedValue(concessionPublication);

            // Act
            const result = await recordConcessionStateGazetteIssue({
                concessionPublicationId: concessionPublication.id,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(
                concessionPublication.id,
            );
            expect(concessionPublication.stateGazetteIssueNumber).toBe(
                stateGazetteIssueNumber,
            );
            expect(concessionPublication.stateGazetteIssueDate).toEqual(
                stateGazetteIssueDate,
            );
            expect(stampStateGazetteIssueMock).toHaveBeenCalledWith(
                concessionPublication,
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                concessionId: concessionPublication.concessionId,
                concessionPublicationId: concessionPublication.id,
                stateGazetteIssueNumber,
            });
        });
    });

    describe("failure", () => {
        it("returns not found when the notice no longer exists under its lock", async () => {
            // Arrange
            const concessionPublicationId = deferredPublication().id;
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await recordConcessionStateGazetteIssue({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(stampStateGazetteIssueMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("refuses a notice that was not published without its issue", async () => {
            // Arrange
            const concessionPublication = buildConcessionPublication({
                status: ConcessionPublicationStatus.Published,
            });
            findByIdForUpdateMock.mockResolvedValue(concessionPublication);

            // Act
            const result = await recordConcessionStateGazetteIssue({
                concessionPublicationId: concessionPublication.id,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.stateGazetteIssueNotPending,
            );
            expect(stampStateGazetteIssueMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
