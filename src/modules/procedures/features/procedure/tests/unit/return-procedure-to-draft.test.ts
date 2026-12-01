import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { returnProcedureToDraft } from "../../application/return-procedure-to-draft/return-procedure-to-draft";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

let findByIdMock: MockInstance<typeof procedureRepository.findById>;
let updateIfUnchangedMock: MockInstance<
    typeof procedureRepository.updateIfUnchanged
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const returnToDraftMock = vi.fn();

function buildProcedure() {
    return {
        id: procedureId,
        status: ProcedureStatus.PendingPublication,
        returnToDraft: returnToDraftMock,
    } as never;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(database, "executeInTransaction").mockImplementation(
        async (operation) => operation(),
    );
    findByIdMock = vi
        .spyOn(procedureRepository, "findById")
        .mockResolvedValue(buildProcedure() as never);
    returnToDraftMock.mockReturnValue(success());
    updateIfUnchangedMock = vi
        .spyOn(procedureRepository, "updateIfUnchanged")
        .mockResolvedValue(true);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("returnProcedureToDraft", () => {
    describe("success", () => {
        it("returns the procedure to draft against the status it was loaded with", async () => {
            // Arrange
            const procedure = buildProcedure();
            findByIdMock.mockResolvedValue(procedure);

            // Act
            const result = await returnProcedureToDraft(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(returnToDraftMock).toHaveBeenCalledTimes(1);
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(procedure, {
                status: ProcedureStatus.PendingPublication,
            });
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the procedure does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await returnProcedureToDraft(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns the transition failure without saving the procedure", async () => {
            // Arrange
            const notReturnable = failure({
                kind: failureKind.state,
                messageKeyword: "notReturnable",
            });
            returnToDraftMock.mockReturnValue(notReturnable);

            // Act
            const result = await returnProcedureToDraft(procedureId);

            // Assert
            expect(result).toBe(notReturnable);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns a state error when the procedure changed since it was loaded", async () => {
            // Arrange
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result = await returnProcedureToDraft(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});
