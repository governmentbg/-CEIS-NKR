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
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { openingDecisionRepository } from "../../../opening-decision/infrastructure/opening-decision-repository";
import * as getTerminationDecisionModule from "../../../termination-decision/application/get-termination-decision-by-procedure-id/get-termination-decision-by-procedure-id";
import { terminateProcedureUseCase } from "../../application/terminate-procedure/terminate-procedure";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const logTerminationMock = vi.fn();
let getTerminationDecisionMock: MockInstance<
    typeof getTerminationDecisionModule.getTerminationDecisionByProcedureId
>;
let updateIfUnchangedMock: MockInstance<
    typeof procedureRepository.updateIfUnchanged
>;
let createProcedureMock: MockInstance<typeof procedureRepository.create>;
let createOpeningDecisionMock: MockInstance<
    typeof openingDecisionRepository.create
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const repeatProcedureId = "019ee082-2000-7000-a92b-02af505a2bb6";
const decisionDate = new Date("2026-05-05T00:00:00.000Z");
const now = new Date("2026-10-14T08:30:00.000Z");

const terminateMock = vi.fn();
const createRepeatMock = vi.fn();
const ensureSignedMock = vi.fn();

function buildProcedure() {
    return {
        id: procedureId,
        status: ProcedureStatus.Open,
        isAboveEuropeanThreshold: false,
        terminate: terminateMock,
        createRepeat: createRepeatMock,
    } as never;
}

function buildDecision(
    overrides: {
        decisionDate?: Date | null;
        createsRepeatProcedure?: boolean;
    } = {},
) {
    return {
        decisionDate: decisionDate,
        createsRepeatProcedure: false,
        ensureSigned: ensureSignedMock,
        ...overrides,
    } as never;
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(logTerminationMock);
    vi.spyOn(database, "executeInTransaction").mockImplementation(
        async (operation) => operation(),
    );
    getTerminationDecisionMock = vi
        .spyOn(
            getTerminationDecisionModule,
            "getTerminationDecisionByProcedureId",
        )
        .mockResolvedValue(buildDecision() as never);
    updateIfUnchangedMock = vi
        .spyOn(procedureRepository, "updateIfUnchanged")
        .mockResolvedValue(true);
    createProcedureMock = vi
        .spyOn(procedureRepository, "create")
        .mockResolvedValue(undefined as never);
    createOpeningDecisionMock = vi
        .spyOn(openingDecisionRepository, "create")
        .mockResolvedValue(undefined as never);
    ensureSignedMock.mockReturnValue(success());
    terminateMock.mockReturnValue(success());
    createRepeatMock.mockReturnValue(
        success({
            repeatProcedure: {
                id: repeatProcedureId,
                isAboveEuropeanThreshold: false,
            },
        }),
    );
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("terminateProcedureUseCase", () => {
    describe("success", () => {
        it("terminates the procedure at the decision date and logs it when no repeat is created", async () => {
            // Arrange
            const procedure = buildProcedure();

            // Act
            const result = await terminateProcedureUseCase(procedure);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                procedureId,
                repeatProcedureId: null,
            });
            expect(terminateMock).toHaveBeenCalledWith({
                finishedAt: decisionDate,
            });
            expect(createRepeatMock).not.toHaveBeenCalled();
            expect(logTerminationMock).toHaveBeenCalledWith({ procedureId });
        });

        it("terminates the procedure into a repeat procedure that has no opening decision of its own", async () => {
            // Arrange
            getTerminationDecisionMock.mockResolvedValue(
                buildDecision({ createsRepeatProcedure: true }),
            );

            // Act
            const result = await terminateProcedureUseCase(buildProcedure());

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                procedureId,
                repeatProcedureId,
            });
            expect(createProcedureMock).toHaveBeenCalledTimes(1);
            expect(createOpeningDecisionMock).not.toHaveBeenCalled();
        });

        it("dates the termination at the current moment when the decision carries no date", async () => {
            // Arrange
            getTerminationDecisionMock.mockResolvedValue(
                buildDecision({ decisionDate: null }),
            );

            // Act
            await terminateProcedureUseCase(buildProcedure());

            // Assert
            expect(terminateMock).toHaveBeenCalledWith({
                finishedAt: now,
            });
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the procedure has no termination decision", async () => {
            // Arrange
            getTerminationDecisionMock.mockResolvedValue(null);

            // Act
            const result = await terminateProcedureUseCase(buildProcedure());

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(terminateMock).not.toHaveBeenCalled();
        });

        it("returns the repeat creation failure without terminating", async () => {
            // Arrange
            getTerminationDecisionMock.mockResolvedValue(
                buildDecision({ createsRepeatProcedure: true }),
            );
            const noRepeat = failure({
                kind: failureKind.state,
                messageKeyword: "repeatNotAllowed",
            });
            createRepeatMock.mockReturnValue(noRepeat);

            // Act
            const result = await terminateProcedureUseCase(buildProcedure());

            // Assert
            expect(result).toBe(noRepeat);
            expect(terminateMock).not.toHaveBeenCalled();
        });

        it("returns the termination failure of a procedure that cannot terminate into a repeat", async () => {
            // Arrange
            getTerminationDecisionMock.mockResolvedValue(
                buildDecision({ createsRepeatProcedure: true }),
            );
            const notTerminable = failure({
                kind: failureKind.state,
                messageKeyword: "procedureNotTerminable",
            });
            terminateMock.mockReturnValue(notTerminable);

            // Act
            const result = await terminateProcedureUseCase(buildProcedure());

            // Assert
            expect(result).toBe(notTerminable);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns a state error and creates nothing when the procedure changed during a repeat termination", async () => {
            // Arrange
            getTerminationDecisionMock.mockResolvedValue(
                buildDecision({ createsRepeatProcedure: true }),
            );
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result = await terminateProcedureUseCase(buildProcedure());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(createProcedureMock).not.toHaveBeenCalled();
            expect(logTerminationMock).not.toHaveBeenCalled();
        });
    });
});
