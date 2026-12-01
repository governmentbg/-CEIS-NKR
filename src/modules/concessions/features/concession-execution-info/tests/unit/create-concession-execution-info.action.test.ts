import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: { canManageConcession: vi.fn() },
}));
vi.mock("../../../concession", () => ({ getConcession: vi.fn() }));
vi.mock(
    "../../application/create-concession-execution-info/create-concession-execution-info",
    () => ({ createConcessionExecutionInfo: vi.fn() }),
);

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../../../concession";
import { createConcessionExecutionInfo } from "../../application/create-concession-execution-info/create-concession-execution-info";
import { createConcessionExecutionInfoAction } from "../../application/create-concession-execution-info/create-concession-execution-info.action";
import {
    buildConcession,
    fixtureConcedentOrganizationId,
    fixtureConcessionId,
    fixtureExecutionInfoId,
    fixturePublicationFormId,
    fixtureReportingYear,
} from "./concession-execution-info-fixtures";

const revalidatePathMock = vi.mocked(revalidatePath);
const canManageConcessionMock = vi.mocked(
    concessionAuthorizationService.canManageConcession,
);
const getConcessionMock = vi.mocked(getConcession);
const createConcessionExecutionInfoMock = vi.mocked(
    createConcessionExecutionInfo,
);

const input = {
    concessionId: fixtureConcessionId,
    reportingYear: fixtureReportingYear,
};

describe("createConcessionExecutionInfoAction", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("success", () => {
        it("creates the report for an authorized officer and revalidates the concession layout", async () => {
            // Arrange
            const concession = buildConcession();
            const created = {
                executionInfoId: fixtureExecutionInfoId,
                publicationFormId: fixturePublicationFormId,
                firstSectionId: "section-1",
            };
            getConcessionMock.mockResolvedValue(concession);
            createConcessionExecutionInfoMock.mockResolvedValue(
                success(created),
            );

            // Act
            const result = await createConcessionExecutionInfoAction(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(created);
            expect(getConcessionMock).toHaveBeenCalledWith(fixtureConcessionId);
            expect(canManageConcessionMock).toHaveBeenCalledWith(concession);
            expect(createConcessionExecutionInfoMock).toHaveBeenCalledWith({
                concession,
                reportingYear: fixtureReportingYear,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${fixtureConcedentOrganizationId}/concessions/${fixtureConcessionId}`,
                "layout",
            );
        });
    });

    describe("failure", () => {
        it("rejects input whose reporting year is not a whole number", async () => {
            // Arrange
            const invalidInput = { ...input, reportingYear: 2025.5 };

            // Act
            const result =
                await createConcessionExecutionInfoAction(invalidInput);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["reportingYear"]],
            });
            expect(getConcessionMock).not.toHaveBeenCalled();
        });

        it("reports a concession that does not exist as not found", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionExecutionInfoAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(createConcessionExecutionInfoMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.concessions.executionInfo.errors.concessionNotOpen,
            });
            getConcessionMock.mockResolvedValue(buildConcession());
            createConcessionExecutionInfoMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await createConcessionExecutionInfoAction(input);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
