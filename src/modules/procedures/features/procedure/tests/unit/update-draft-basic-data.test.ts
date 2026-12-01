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
import * as procedurePublication from "../../../procedure-publication";
import { updateDraftBasicDataUseCase } from "../../application/update-draft-basic-data/update-draft-basic-data";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

let findByIdForUpdateMock: MockInstance<
    typeof procedureRepository.findByIdForUpdate
>;
let updateIfUnchangedMock: MockInstance<
    typeof procedureRepository.updateIfUnchanged
>;
let isSubjectLockedMock: MockInstance<
    typeof procedurePublication.isProcedureSubjectLockedByOpeningNotice
>;
let syncMock: MockInstance<typeof procedurePublication.syncPublicationForm>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concessionName = "Плажна концесия";
const input = { concessionName } as never;
const updateDraftBasicDataMock = vi.fn();
const staleProcedureUpdateMock = vi.fn();

const staleProcedure = {
    id: procedureId,
    status: ProcedureStatus.Draft,
    updateDraftBasicData: staleProcedureUpdateMock,
} as never;

const lockedProcedure = {
    id: procedureId,
    status: ProcedureStatus.Draft,
    updateDraftBasicData: updateDraftBasicDataMock,
} as never;

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    updateDraftBasicDataMock.mockReturnValue(success());
    findByIdForUpdateMock = vi
        .spyOn(procedureRepository, "findByIdForUpdate")
        .mockResolvedValue(lockedProcedure);
    updateIfUnchangedMock = vi
        .spyOn(procedureRepository, "updateIfUnchanged")
        .mockResolvedValue(true);
    isSubjectLockedMock = vi
        .spyOn(procedurePublication, "isProcedureSubjectLockedByOpeningNotice")
        .mockResolvedValue(false);
    syncMock = vi
        .spyOn(procedurePublication, "syncPublicationForm")
        .mockResolvedValue(undefined as never);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateDraftBasicDataUseCase", () => {
    describe("success", () => {
        it("updates the locked draft against the status it was locked with and syncs its publication form", async () => {
            // Act
            const result = await updateDraftBasicDataUseCase(
                staleProcedure,
                input,
            );

            // Assert
            expectSuccessResult(result);
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(procedureId);
            expect(updateDraftBasicDataMock).toHaveBeenCalledWith(
                expect.objectContaining({ concessionName }),
                { isSubjectLocked: false },
            );
            expect(staleProcedureUpdateMock).not.toHaveBeenCalled();
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(
                lockedProcedure,
                { status: ProcedureStatus.Draft },
            );
            expect(syncMock).toHaveBeenCalledWith(lockedProcedure);
        });

        it("decides the subject lock on the locked procedure while an opening notice exists", async () => {
            // Arrange
            isSubjectLockedMock.mockResolvedValue(true);

            // Act
            const result = await updateDraftBasicDataUseCase(
                staleProcedure,
                input,
            );

            // Assert
            expectSuccessResult(result);
            expect(isSubjectLockedMock).toHaveBeenCalledWith(lockedProcedure);
            expect(updateDraftBasicDataMock).toHaveBeenCalledWith(
                expect.objectContaining({ concessionName }),
                { isSubjectLocked: true },
            );
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the procedure row vanishes under the lock", async () => {
            // Arrange
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await updateDraftBasicDataUseCase(
                staleProcedure,
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(isSubjectLockedMock).not.toHaveBeenCalled();
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
            expect(syncMock).not.toHaveBeenCalled();
        });

        it("returns the draft update failure without saving or syncing the procedure", async () => {
            // Arrange
            const invalid = failure({
                kind: failureKind.validation,
                messageKeyword: "concessionNameRequired",
            });
            updateDraftBasicDataMock.mockReturnValue(invalid);

            // Act
            const result = await updateDraftBasicDataUseCase(
                staleProcedure,
                input,
            );

            // Assert
            expect(result).toBe(invalid);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
            expect(syncMock).not.toHaveBeenCalled();
        });

        it("returns a state error without syncing when the procedure is no longer a draft", async () => {
            // Arrange
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result = await updateDraftBasicDataUseCase(
                staleProcedure,
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(syncMock).not.toHaveBeenCalled();
        });
    });
});
