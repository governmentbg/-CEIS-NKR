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
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import { BgPublicationFormKey } from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { recordProcedureStateGazetteIssue } from "../../application/record-procedure-state-gazette-issue/record-procedure-state-gazette-issue";
import { ProcedurePublication } from "../../domain/procedure-publication";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

const writeLogMock = vi.fn();
let findByIdForUpdateMock: MockInstance<
    typeof procedurePublicationRepository.findByIdForUpdate
>;
let stampStateGazetteIssueMock: MockInstance<
    typeof procedurePublicationRepository.stampStateGazetteIssue
>;

const procedureId = createUuid();
const stateGazetteIssueNumber = "бр. 84 от 2026 г.";
const stateGazetteIssueDate = new Date("2026-10-14T00:00:00.000Z");

function publishedOpeningNotice({
    isDeferred,
}: {
    readonly isDeferred: boolean;
}): ProcedurePublication {
    const result = ProcedurePublication.create({
        procedureId,
        publicationFormId: createUuid(),
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        isRepeat: false,
        isAboveEuropeanThreshold: false,
        regimes: [],
    });
    expectSuccessResult(result);
    result.value.syncStatus(ProcedurePublicationStatus.Submitted);
    if (isDeferred) {
        expectSuccessResult(
            result.value.deferStateGazetteIssue(
                new Date("2026-10-10T08:00:00.000Z"),
            ),
        );
    }
    result.value.syncStatus(ProcedurePublicationStatus.Published);

    return result.value;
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
        procedurePublicationRepository,
        "findByIdForUpdate",
    );
    stampStateGazetteIssueMock = vi
        .spyOn(procedurePublicationRepository, "stampStateGazetteIssue")
        .mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("recordProcedureStateGazetteIssue", () => {
    describe("success", () => {
        it("stamps the issue on the locked notice and logs it", async () => {
            // Arrange
            const procedurePublication = publishedOpeningNotice({
                isDeferred: true,
            });
            findByIdForUpdateMock.mockResolvedValue(procedurePublication);

            // Act
            const result = await recordProcedureStateGazetteIssue({
                procedurePublicationId: procedurePublication.id,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(
                procedurePublication.id,
            );
            expect(procedurePublication.stateGazetteIssueNumber).toBe(
                stateGazetteIssueNumber,
            );
            expect(procedurePublication.stateGazetteIssueDate).toEqual(
                stateGazetteIssueDate,
            );
            expect(stampStateGazetteIssueMock).toHaveBeenCalledWith(
                procedurePublication,
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                procedurePublicationId: procedurePublication.id,
                stateGazetteIssueNumber,
            });
        });
    });

    describe("failure", () => {
        it("reports a publication that no longer exists", async () => {
            // Arrange
            const procedurePublicationId = createUuid();
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await recordProcedureStateGazetteIssue({
                procedurePublicationId,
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
            const procedurePublication = publishedOpeningNotice({
                isDeferred: false,
            });
            findByIdForUpdateMock.mockResolvedValue(procedurePublication);

            // Act
            const result = await recordProcedureStateGazetteIssue({
                procedurePublicationId: procedurePublication.id,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.stateGazetteIssueNotPending,
            );
            expect(stampStateGazetteIssueMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
