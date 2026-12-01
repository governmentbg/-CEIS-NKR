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
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as openingDecision from "../../../opening-decision";
import * as procedureDocuments from "../../../procedure-documents";
import * as procedurePublication from "../../../procedure-publication";
import { validateProcedureForPublishing } from "../../application/validate-procedure-for-publishing/validate-procedure-for-publishing";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

let getProcedureOpeningActMock: MockInstance<
    typeof openingDecision.getProcedureOpeningAct
>;

function buildProcedure() {
    return {
        id: procedureId,
        validateForPublication: () => success(),
    } as never;
}

beforeEach(() => {
    getProcedureOpeningActMock = vi.spyOn(
        openingDecision,
        "getProcedureOpeningAct",
    );
    vi.spyOn(
        procedureDocuments,
        "validateProcedureDocuments",
    ).mockResolvedValue(success());
    vi.spyOn(
        procedurePublication,
        "getProcedurePublicationSubmitState",
    ).mockResolvedValue(success({ readyToSubmit: success() }) as never);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("validateProcedureForPublishing", () => {
    describe("success", () => {
        it("reports a procedure with no opening decision as not signed and not valid", async () => {
            // Arrange
            getProcedureOpeningActMock.mockResolvedValue(null);

            // Act
            const validation = await validateProcedureForPublishing(
                buildProcedure(),
            );

            // Assert
            expect(getProcedureOpeningActMock).toHaveBeenCalledWith(
                procedureId,
            );
            expect(validation.openingDecision).toEqual(
                failure({
                    kind: failureKind.state,
                    messageKeyword:
                        str.procedures.errors.openingDecisionNotSigned,
                }),
            );
            expect(validation.isValid).toBe(false);
        });

        it("accepts a repeat opened by its predecessor's signed termination decision", async () => {
            // Arrange
            getProcedureOpeningActMock.mockResolvedValue({
                kind: "repeatTerminationDecision",
                decisionId: "019ee082-1de6-7000-a92b-01af505a2bb7",
                sourceProcedureId: "019ee082-1de6-7000-a92b-01af505a2bb8",
                isSigned: true,
                decisionNumber: "РД-20",
                decisionDate: new Date("2026-11-10T00:00:00.000Z"),
            });

            // Act
            const validation = await validateProcedureForPublishing(
                buildProcedure(),
            );

            // Assert
            expect(validation.openingDecision).toEqual(success());
            expect(validation.isValid).toBe(true);
        });
    });
});
