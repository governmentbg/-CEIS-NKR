import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";
import { str } from "@/building-blocks/application/localization";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import * as procedureFeature from "../../../procedure";
import {
    ensureExistingProcedureDocumentsEditable,
    ensureProcedureDocumentsAddable,
    ensureProcedureDocumentsAddableIgnoringEnrichment,
} from "../../application/ensure-procedure-documents-editable/ensure-procedure-documents-editable";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentId = "019ee082-1de6-7000-a92b-01af505a2bc2";

let findProcedureAmendmentIdSpy: MockInstance<
    typeof procedureFeature.findProcedureAmendmentId
>;

function buildProcedure(
    existingDocumentsResult: Result,
    enrichmentResult: Result = success(),
) {
    return {
        id: procedureId,
        isAmendment: false,
        ensureNotAwaitingEnrichment: vi.fn().mockReturnValue(enrichmentResult),
        ensureExistingDocumentsEditable: vi
            .fn()
            .mockReturnValue(existingDocumentsResult),
    };
}

function awaitingEnrichmentFailure(): Result {
    return failure({
        kind: failureKind.state,
        messageKeyword: keywords.migratedRecord.errors.awaitingEnrichment,
    });
}

beforeEach(() => {
    findProcedureAmendmentIdSpy = vi
        .spyOn(procedureFeature, "findProcedureAmendmentId")
        .mockResolvedValue(null);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("ensureExistingProcedureDocumentsEditable", () => {
    describe("success", () => {
        it("passes a procedure without an amendment whose existing documents may change", async () => {
            // Arrange
            const procedure = buildProcedure(success());

            // Act
            const result = await ensureExistingProcedureDocumentsEditable(
                procedure as never,
            );

            // Assert
            expectSuccessResult(result);
            expect(findProcedureAmendmentIdSpy).toHaveBeenCalledWith(
                procedureId,
            );
        });
    });

    describe("failure", () => {
        it("returns the enrichment lock of a migrated procedure awaiting enrichment without looking up an amendment", async () => {
            // Arrange
            const procedure = buildProcedure(
                success(),
                awaitingEnrichmentFailure(),
            );

            // Act
            const result = await ensureExistingProcedureDocumentsEditable(
                procedure as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.common.migratedRecord.errors.awaitingEnrichment,
            );
            expect(findProcedureAmendmentIdSpy).not.toHaveBeenCalled();
        });

        it("returns the amendment lock without consulting the procedure", async () => {
            // Arrange
            findProcedureAmendmentIdSpy.mockResolvedValue(amendmentId);
            const procedure = buildProcedure(success());

            // Act
            const result = await ensureExistingProcedureDocumentsEditable(
                procedure as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentsLockedByAmendment,
            );
            expect(
                procedure.ensureExistingDocumentsEditable,
            ).not.toHaveBeenCalled();
        });

        it("returns the procedure's refusal when no amendment exists", async () => {
            // Arrange
            const messageKeyword =
                keywords.procedures.errors
                    .procedureDocumentsChangeRequiresAmendment;
            const procedure = buildProcedure(
                failure({ kind: failureKind.state, messageKeyword }),
            );

            // Act
            const result = await ensureExistingProcedureDocumentsEditable(
                procedure as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(messageKeyword);
        });
    });
});

describe("ensureProcedureDocumentsAddable", () => {
    describe("success", () => {
        it("accepts a new document on a procedure without an amendment that is not awaiting enrichment", async () => {
            // Arrange
            const procedure = buildProcedure(success());

            // Act
            const result = await ensureProcedureDocumentsAddable(
                procedure as never,
            );

            // Assert
            expectSuccessResult(result);
        });

        it("accepts a new document on a migrated procedure awaiting enrichment when the enrichment is ignored", async () => {
            // Arrange
            const procedure = buildProcedure(
                success(),
                awaitingEnrichmentFailure(),
            );

            // Act
            const result =
                await ensureProcedureDocumentsAddableIgnoringEnrichment(
                    procedure as never,
                );

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("refuses a new document on a migrated procedure awaiting enrichment", async () => {
            // Arrange
            const procedure = buildProcedure(
                success(),
                awaitingEnrichmentFailure(),
            );

            // Act
            const result = await ensureProcedureDocumentsAddable(
                procedure as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.common.migratedRecord.errors.awaitingEnrichment,
            );
        });
    });
});
