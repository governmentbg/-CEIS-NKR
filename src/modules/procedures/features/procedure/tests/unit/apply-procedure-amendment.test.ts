import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import * as reassignAmendmentDecisionModule from "../../../amendment-decision/application/reassign-amendment-decision/reassign-amendment-decision";
import * as applyAmendmentProcedureDocuments from "../../../procedure-documents/application/apply-amendment-procedure-documents/apply-amendment-procedure-documents";
import * as reassignAmendmentCorrigendumModule from "../../../procedure-publication/application/reassign-amendment-corrigendum/reassign-amendment-corrigendum";
import { applyProcedureAmendment } from "../../application/apply-procedure-amendment/apply-procedure-amendment";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

let findByIdMock: MockInstance<typeof procedureRepository.findById>;
let updateIfUnchangedMock: MockInstance<
    typeof procedureRepository.updateIfUnchanged
>;
let deleteAmendmentMock: MockInstance<
    typeof procedureRepository.deleteAmendment
>;
let buildMergeMock: MockInstance<
    typeof applyAmendmentProcedureDocuments.buildAmendmentProcedureDocumentMerge
>;
let saveMergeMock: MockInstance<
    typeof applyAmendmentProcedureDocuments.saveAmendmentProcedureDocumentMerge
>;
let reassignDecisionMock: MockInstance<
    typeof reassignAmendmentDecisionModule.reassignAmendmentDecision
>;
let reassignCorrigendumMock: MockInstance<
    typeof reassignAmendmentCorrigendumModule.reassignAmendmentCorrigendum
>;

const now = new Date("2026-10-14T08:30:00.000Z");
const amendmentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const originalId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentDecisionId = "019ee082-2111-7000-a92b-03af505a2bb6";

const applyAmendmentMock = vi.fn();
const resumeFromSuspensionMock = vi.fn();

type ProcedureDouble = {
    id: string;
    isAmendment: boolean;
    amendmentOfProcedureId: string | null;
    status: string;
    applyAmendment: typeof applyAmendmentMock;
    resumeFromSuspension: typeof resumeFromSuspensionMock;
};

function buildProcedure(overrides: Partial<ProcedureDouble> = {}) {
    return {
        id: originalId,
        isAmendment: false,
        amendmentOfProcedureId: null,
        status: ProcedureStatus.Open,
        applyAmendment: applyAmendmentMock,
        resumeFromSuspension: resumeFromSuspensionMock,
        ...overrides,
    } as never;
}

function buildAmendment(overrides: Partial<ProcedureDouble> = {}) {
    return buildProcedure({
        id: amendmentId,
        isAmendment: true,
        amendmentOfProcedureId: originalId,
        ...overrides,
    });
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    findByIdMock = vi
        .spyOn(procedureRepository, "findById")
        .mockResolvedValue(undefined as never);
    updateIfUnchangedMock = vi
        .spyOn(procedureRepository, "updateIfUnchanged")
        .mockResolvedValue(true);
    deleteAmendmentMock = vi
        .spyOn(procedureRepository, "deleteAmendment")
        .mockResolvedValue(undefined as never);
    buildMergeMock = vi
        .spyOn(
            applyAmendmentProcedureDocuments,
            "buildAmendmentProcedureDocumentMerge",
        )
        .mockResolvedValue(success({}) as never);
    saveMergeMock = vi
        .spyOn(
            applyAmendmentProcedureDocuments,
            "saveAmendmentProcedureDocumentMerge",
        )
        .mockResolvedValue(undefined as never);
    reassignDecisionMock = vi
        .spyOn(reassignAmendmentDecisionModule, "reassignAmendmentDecision")
        .mockResolvedValue({ moved: true, amendmentDecisionId });
    reassignCorrigendumMock = vi
        .spyOn(
            reassignAmendmentCorrigendumModule,
            "reassignAmendmentCorrigendum",
        )
        .mockResolvedValue(success({ moved: true }));
    applyAmendmentMock.mockReturnValue(success());
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("applyProcedureAmendment", () => {
    describe("success", () => {
        it("applies the amendment onto the original and removes the amendment", async () => {
            // Arrange
            const amendment = buildAmendment();
            const original = buildProcedure();
            findByIdMock
                .mockResolvedValueOnce(amendment)
                .mockResolvedValueOnce(original);

            // Act
            const result = await applyProcedureAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
            expect(applyAmendmentMock).toHaveBeenCalledWith(amendment);
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(original, {
                status: ProcedureStatus.Open,
            });
            expect(reassignDecisionMock).toHaveBeenCalledWith({
                amendmentId,
                targetProcedureId: originalId,
            });
            expect(reassignCorrigendumMock).toHaveBeenCalledWith({
                amendmentId,
                targetProcedureId: originalId,
                amendmentDecisionId,
            });
            expect(saveMergeMock).toHaveBeenCalledTimes(1);
            expect(deleteAmendmentMock).toHaveBeenCalledWith(amendmentId);
        });

        it("skips an amendment that is already applied back", async () => {
            // Arrange
            findByIdMock.mockResolvedValueOnce(null);

            // Act
            const result = await applyProcedureAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
            expect(applyAmendmentMock).not.toHaveBeenCalled();
        });

        it("leaves a suspended original suspended", async () => {
            // Arrange
            const original = buildProcedure({
                status: ProcedureStatus.Suspended,
            });
            findByIdMock
                .mockResolvedValueOnce(buildAmendment())
                .mockResolvedValueOnce(original);

            // Act
            const result = await applyProcedureAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
            expect(resumeFromSuspensionMock).not.toHaveBeenCalled();
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(original, {
                status: ProcedureStatus.Suspended,
            });
        });
    });

    describe("failure", () => {
        it("stops before deleting the amendment when its corrigendum cannot be linked to the decision", async () => {
            // Arrange
            findByIdMock
                .mockResolvedValueOnce(buildAmendment())
                .mockResolvedValueOnce(buildProcedure());
            const linkFailure = failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .corrigendumAmendmentDecisionAlreadyLinked,
            });
            reassignCorrigendumMock.mockResolvedValue(linkFailure);

            // Act
            const result = await applyProcedureAmendment(amendmentId);

            // Assert
            expect(result).toEqual(linkFailure);
            expect(deleteAmendmentMock).not.toHaveBeenCalled();
            expect(saveMergeMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the amendment names no original", async () => {
            // Arrange
            findByIdMock.mockResolvedValueOnce(
                buildAmendment({ amendmentOfProcedureId: null }),
            );

            // Act
            const result = await applyProcedureAmendment(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(applyAmendmentMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the original procedure does not exist", async () => {
            // Arrange
            findByIdMock
                .mockResolvedValueOnce(buildAmendment())
                .mockResolvedValueOnce(null);

            // Act
            const result = await applyProcedureAmendment(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns the apply failure of the original without writing anything", async () => {
            // Arrange
            findByIdMock
                .mockResolvedValueOnce(buildAmendment())
                .mockResolvedValueOnce(buildProcedure());
            const refused = failure({
                kind: failureKind.state,
                messageKeyword: "amendmentNotApplicable",
            });
            applyAmendmentMock.mockReturnValue(refused);

            // Act
            const result = await applyProcedureAmendment(amendmentId);

            // Assert
            expect(result).toBe(refused);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns the document merge failure without writing the original", async () => {
            // Arrange
            findByIdMock
                .mockResolvedValueOnce(buildAmendment())
                .mockResolvedValueOnce(buildProcedure());
            const refused = failure({
                kind: failureKind.state,
                messageKeyword: "documentMergeFailed",
            });
            buildMergeMock.mockResolvedValue(refused as never);

            // Act
            const result = await applyProcedureAmendment(amendmentId);

            // Assert
            expect(result).toBe(refused);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns a state error when the original changed while the amendment was being applied", async () => {
            // Arrange
            findByIdMock
                .mockResolvedValueOnce(buildAmendment())
                .mockResolvedValueOnce(buildProcedure());
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result = await applyProcedureAmendment(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(deleteAmendmentMock).not.toHaveBeenCalled();
            expect(saveMergeMock).not.toHaveBeenCalled();
        });
    });
});
