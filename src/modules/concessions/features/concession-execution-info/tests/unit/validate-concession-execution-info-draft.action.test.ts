import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/publication-forms-shared", () => ({
    publicationFormService: { validateDraft: vi.fn() },
}));
vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: {
        canManageConcessionExecutionInfo: vi.fn(),
    },
}));
vi.mock("../../application/concession-execution-info-binding-resolver", () => ({
    createConcessionExecutionInfoBindingResolver: vi.fn(),
}));

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { createConcessionExecutionInfoBindingResolver } from "../../application/concession-execution-info-binding-resolver";
import { validateConcessionExecutionInfoDraftAction } from "../../application/validate-concession-execution-info-draft/validate-concession-execution-info-draft.action";
import {
    buildConcession,
    buildExecutionInfo,
    fixtureExecutionInfoId,
    fixturePublicationFormId,
} from "./concession-execution-info-fixtures";

const canManageMock = vi.mocked(
    concessionAuthorizationService.canManageConcessionExecutionInfo,
);
const validateDraftMock = vi.mocked(publicationFormService.validateDraft);
const createResolverMock = vi.mocked(
    createConcessionExecutionInfoBindingResolver,
);

const input = { executionInfoId: fixtureExecutionInfoId };
const validationReport = {
    passed: true,
    issues: [],
    checkedAt: "2026-10-14T10:00:00.000Z",
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("validateConcessionExecutionInfoDraftAction", () => {
    describe("success", () => {
        it("validates the draft of an authorized report with its binding resolver", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();
            const concession = buildConcession();
            const resolver = vi.fn();
            canManageMock.mockResolvedValue(
                success({ executionInfo, concession }) as never,
            );
            createResolverMock.mockReturnValue(resolver as never);
            validateDraftMock.mockResolvedValue(success(validationReport));

            // Act
            const result =
                await validateConcessionExecutionInfoDraftAction(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(validationReport);
            expect(createResolverMock).toHaveBeenCalledWith(
                concession,
                executionInfo,
            );
            expect(validateDraftMock).toHaveBeenCalledWith(
                fixturePublicationFormId,
                resolver,
            );
        });
    });

    describe("failure", () => {
        it("rejects an execution info id that is not a uuid without checking authorization", async () => {
            // Arrange
            const invalidInput = { executionInfoId: "not-a-uuid" };

            // Act
            const result =
                await validateConcessionExecutionInfoDraftAction(invalidInput);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["executionInfoId"]],
            });
            expect(canManageMock).not.toHaveBeenCalled();
            expect(validateDraftMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without validating", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageMock.mockResolvedValue(authorizationFailure as never);

            // Act
            const result =
                await validateConcessionExecutionInfoDraftAction(input);

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(validateDraftMock).not.toHaveBeenCalled();
        });
    });
});
