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
import * as amendmentDecision from "../../../amendment-decision/application/get-amendment-decision-by-procedure-id/get-amendment-decision-by-procedure-id";
import * as procedureDocuments from "../../../procedure-documents";
import * as corrigendumSubmitState from "../../../procedure-publication/application/get-procedure-corrigendum-submit-state/get-procedure-corrigendum-submit-state";
import { validateAmendmentForPublishing } from "../../application/publish-procedure-amendment/validate-amendment-for-publishing/validate-amendment-for-publishing";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

let getAmendmentDecisionByProcedureIdMock: MockInstance<
    typeof amendmentDecision.getAmendmentDecisionByProcedureId
>;
let validateProcedureDocumentsMock: MockInstance<
    typeof procedureDocuments.validateProcedureDocuments
>;
let validateAmendmentDocumentationChangeMock: MockInstance<
    typeof procedureDocuments.validateAmendmentDocumentationChange
>;

const requiredDocumentMissing = failure({
    kind: failureKind.validation,
    messageKeyword: str.procedures.errors.procedureDocumentRequiredTypeMissing,
});
const documentationChangeMissing = failure({
    kind: failureKind.validation,
    messageKeyword: str.procedures.errors.amendmentDocumentationChangeMissing,
});

function buildSignedDecision(hasDocumentationChanges: boolean) {
    return {
        hasDocumentationChanges,
        ensureSigned: () => success(),
    } as never;
}

function buildAmendment() {
    return {
        id: procedureId,
        validateForPublication: () => success(),
    } as never;
}

beforeEach(() => {
    getAmendmentDecisionByProcedureIdMock = vi.spyOn(
        amendmentDecision,
        "getAmendmentDecisionByProcedureId",
    );
    validateProcedureDocumentsMock = vi
        .spyOn(procedureDocuments, "validateProcedureDocuments")
        .mockResolvedValue(success());
    validateAmendmentDocumentationChangeMock = vi
        .spyOn(procedureDocuments, "validateAmendmentDocumentationChange")
        .mockResolvedValue(success());
    vi.spyOn(
        corrigendumSubmitState,
        "getProcedureCorrigendumSubmitState",
    ).mockResolvedValue(success({ readyToSubmit: success() }) as never);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("validateAmendmentForPublishing", () => {
    describe("success", () => {
        it("reports an amendment with no amendment decision as not signed and not valid", async () => {
            // Arrange
            getAmendmentDecisionByProcedureIdMock.mockResolvedValue(null);

            // Act
            const validation = await validateAmendmentForPublishing(
                buildAmendment(),
            );

            // Assert
            expect(getAmendmentDecisionByProcedureIdMock).toHaveBeenCalledWith(
                procedureId,
            );
            expect(validation.amendmentDecision).toEqual(
                failure({
                    kind: failureKind.state,
                    messageKeyword:
                        str.procedures.errors.amendmentDecisionNotSigned,
                }),
            );
            expect(validation.isValid).toBe(false);
        });

        it("reports the documents as not changed when the decision announces documentation changes none were made for", async () => {
            // Arrange
            getAmendmentDecisionByProcedureIdMock.mockResolvedValue(
                buildSignedDecision(true),
            );
            validateAmendmentDocumentationChangeMock.mockResolvedValue(
                documentationChangeMissing,
            );

            // Act
            const validation = await validateAmendmentForPublishing(
                buildAmendment(),
            );

            // Assert
            expect(
                validateAmendmentDocumentationChangeMock,
            ).toHaveBeenCalledWith(procedureId);
            expect(validation.documents).toEqual(documentationChangeMissing);
            expect(validation.isValid).toBe(false);
        });

        it("reports a missing required document ahead of the missing documentation change", async () => {
            // Arrange
            getAmendmentDecisionByProcedureIdMock.mockResolvedValue(
                buildSignedDecision(true),
            );
            validateProcedureDocumentsMock.mockResolvedValue(
                requiredDocumentMissing,
            );
            validateAmendmentDocumentationChangeMock.mockResolvedValue(
                documentationChangeMissing,
            );

            // Act
            const validation = await validateAmendmentForPublishing(
                buildAmendment(),
            );

            // Assert
            expect(validation.documents).toEqual(requiredDocumentMissing);
            expect(validation.isValid).toBe(false);
        });

        it("does not require a documentation change when the decision announces none", async () => {
            // Arrange
            getAmendmentDecisionByProcedureIdMock.mockResolvedValue(
                buildSignedDecision(false),
            );
            validateAmendmentDocumentationChangeMock.mockResolvedValue(
                documentationChangeMissing,
            );

            // Act
            const validation = await validateAmendmentForPublishing(
                buildAmendment(),
            );

            // Assert
            expect(validation.documents).toEqual(success());
            expect(validation.isValid).toBe(true);
        });
    });
});
