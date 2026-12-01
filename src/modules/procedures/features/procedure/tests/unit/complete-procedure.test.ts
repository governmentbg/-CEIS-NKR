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
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import { queuedDomainEventDispatcher } from "@/building-blocks/infrastructure/domain-events";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import * as getEffectiveConcessionaireSelectionDecisionModule from "../../../concessionaire-selection-decision/application/get-effective-concessionaire-selection-decision/get-effective-concessionaire-selection-decision";
import { completeProcedureUseCase } from "../../application/complete-procedure/complete-procedure";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const writeLogMock = vi.fn();
let dispatchManyMock: MockInstance<
    typeof queuedDomainEventDispatcher.dispatchMany
>;
let getDecisionMock: MockInstance<
    typeof getEffectiveConcessionaireSelectionDecisionModule.getEffectiveConcessionaireSelectionDecision
>;
let updateIfUnchangedMock: MockInstance<
    typeof procedureRepository.updateIfUnchanged
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const decisionId = "019ee082-2000-7000-a92b-02af505a2bb6";
const decisionDate = new Date("2026-06-01T00:00:00.000Z");
const now = new Date("2026-10-14T08:30:00.000Z");
const domainEvents = [{ type: "procedure.completed", payload: {} }];

const ensureSignedMock = vi.fn();
const markCompletedMock = vi.fn();

function buildProcedure() {
    return {
        id: procedureId,
        status: ProcedureStatus.Open,
        markCompleted: markCompletedMock,
    } as never;
}

function buildDecision(decisionDateValue: Date | null = decisionDate) {
    return {
        id: decisionId,
        decisionDate: decisionDateValue,
        ensureSigned: ensureSignedMock,
    } as never;
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    vi.spyOn(database, "executeInTransaction").mockImplementation(
        async (operation) => operation(),
    );
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(writeLogMock);
    dispatchManyMock = vi
        .spyOn(queuedDomainEventDispatcher, "dispatchMany")
        .mockResolvedValue(undefined as never);
    getDecisionMock = vi
        .spyOn(
            getEffectiveConcessionaireSelectionDecisionModule,
            "getEffectiveConcessionaireSelectionDecision",
        )
        .mockResolvedValue(undefined as never);
    updateIfUnchangedMock = vi
        .spyOn(procedureRepository, "updateIfUnchanged")
        .mockResolvedValue(true);
    ensureSignedMock.mockReturnValue(success());
    markCompletedMock.mockReturnValue(success({ domainEvents }));
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("completeProcedureUseCase", () => {
    describe("success", () => {
        it("completes the procedure at the signed decision's date, dispatches its events and logs the completion", async () => {
            // Arrange
            const procedure = buildProcedure();
            getDecisionMock.mockResolvedValue(buildDecision());

            // Act
            const result = await completeProcedureUseCase(procedure);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ procedureId });
            expect(markCompletedMock).toHaveBeenCalledWith({
                finishedAt: decisionDate,
            });
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(procedure, {
                status: ProcedureStatus.Open,
            });
            expect(dispatchManyMock).toHaveBeenCalledWith(domainEvents);
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                concessionaireSelectionDecisionId: decisionId,
            });
        });

        it("completes at the current moment when the decision carries no decision date", async () => {
            // Arrange
            getDecisionMock.mockResolvedValue(buildDecision(null));

            // Act
            await completeProcedureUseCase(buildProcedure());

            // Assert
            expect(markCompletedMock).toHaveBeenCalledWith({
                finishedAt: now,
            });
        });
    });

    describe("failure", () => {
        it("refuses to complete a procedure whose concessionaire selection decision is not signed yet", async () => {
            // Arrange
            getDecisionMock.mockResolvedValue(null);

            // Act
            const result = await completeProcedureUseCase(buildProcedure());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(markCompletedMock).not.toHaveBeenCalled();
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns the failure of the decision's signature check without completing", async () => {
            // Arrange
            getDecisionMock.mockResolvedValue(buildDecision());
            const notSigned = failure({
                kind: failureKind.state,
                messageKeyword: "notSigned",
            });
            ensureSignedMock.mockReturnValue(notSigned);

            // Act
            const result = await completeProcedureUseCase(buildProcedure());

            // Assert
            expect(result).toBe(notSigned);
            expect(markCompletedMock).not.toHaveBeenCalled();
        });

        it("returns the failure of the procedure's completion transition", async () => {
            // Arrange
            getDecisionMock.mockResolvedValue(buildDecision());
            const invalid = failure({
                kind: failureKind.state,
                messageKeyword: "invalidTransition",
            });
            markCompletedMock.mockReturnValue(invalid);

            // Act
            const result = await completeProcedureUseCase(buildProcedure());

            // Assert
            expect(result).toBe(invalid);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("does not dispatch or log when the procedure changed concurrently", async () => {
            // Arrange
            getDecisionMock.mockResolvedValue(buildDecision());
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result = await completeProcedureUseCase(buildProcedure());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(dispatchManyMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
