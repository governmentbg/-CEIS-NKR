import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/publication-forms-shared", () => ({
    publicationFormService: { saveDraft: vi.fn() },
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
import { saveConcessionExecutionInfoDraftAction } from "../../application/save-concession-execution-info-draft/save-concession-execution-info-draft.action";
import {
    buildConcession,
    buildExecutionInfo,
    fixtureExecutionInfoId,
    fixturePublicationFormId,
    fixtureReportingYear,
} from "./concession-execution-info-fixtures";

const canManageMock = vi.mocked(
    concessionAuthorizationService.canManageConcessionExecutionInfo,
);
const saveDraftMock = vi.mocked(publicationFormService.saveDraft);
const createResolverMock = vi.mocked(
    createConcessionExecutionInfoBindingResolver,
);

const answers = {
    formKey: "bg:concession-execution-info",
    providerVersion: "v1",
    values: { "reportingYear#0": String(fixtureReportingYear) },
    repeatableInstances: {},
};
const input = { executionInfoId: fixtureExecutionInfoId, answers };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("saveConcessionExecutionInfoDraftAction", () => {
    describe("success", () => {
        it("saves the answers of an authorized report with its binding resolver", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();
            const concession = buildConcession();
            const resolver = vi.fn();
            canManageMock.mockResolvedValue(
                success({ executionInfo, concession }) as never,
            );
            createResolverMock.mockReturnValue(resolver as never);
            saveDraftMock.mockResolvedValue(success());

            // Act
            const result = await saveConcessionExecutionInfoDraftAction(input);

            // Assert
            expectSuccessResult(result);
            expect(createResolverMock).toHaveBeenCalledWith(
                concession,
                executionInfo,
            );
            expect(saveDraftMock).toHaveBeenCalledWith(
                fixturePublicationFormId,
                answers,
                resolver,
            );
        });
    });

    describe("failure", () => {
        it("rejects an execution info id that is not a uuid without checking authorization", async () => {
            // Arrange
            const invalidInput = { ...input, executionInfoId: "not-a-uuid" };

            // Act
            const result =
                await saveConcessionExecutionInfoDraftAction(invalidInput);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["executionInfoId"]],
            });
            expect(canManageMock).not.toHaveBeenCalled();
            expect(saveDraftMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without saving", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageMock.mockResolvedValue(authorizationFailure as never);

            // Act
            const result = await saveConcessionExecutionInfoDraftAction(input);

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(saveDraftMock).not.toHaveBeenCalled();
        });
    });
});
