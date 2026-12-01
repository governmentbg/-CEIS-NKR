import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/publication-forms-shared", () => ({
    publicationFormService: { exportPdf: vi.fn() },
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
import { concessionExecutionInfoDocumentTitle } from "../../application/concession-execution-info-document-title";
import { exportConcessionExecutionInfoPdfAction } from "../../application/export-concession-execution-info-pdf/export-concession-execution-info-pdf.action";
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
const exportPdfMock = vi.mocked(publicationFormService.exportPdf);
const createResolverMock = vi.mocked(
    createConcessionExecutionInfoBindingResolver,
);

const input = { executionInfoId: fixtureExecutionInfoId };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("exportConcessionExecutionInfoPdfAction", () => {
    describe("success", () => {
        it("exports the report of an authorized officer titled by its reporting year and concession name", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();
            const concession = buildConcession();
            const resolver = vi.fn();
            const pdf = { fileName: "report.pdf", content: Buffer.from("pdf") };
            canManageMock.mockResolvedValue(
                success({ executionInfo, concession }) as never,
            );
            createResolverMock.mockReturnValue(resolver as never);
            exportPdfMock.mockResolvedValue(success(pdf) as never);

            // Act
            const result = await exportConcessionExecutionInfoPdfAction(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(pdf);
            expect(exportPdfMock).toHaveBeenCalledWith({
                publicationFormId: fixturePublicationFormId,
                ...concessionExecutionInfoDocumentTitle({
                    reportingYear: fixtureReportingYear,
                    concessionName: concession.concessionName,
                }),
                resolver,
            });
        });
    });

    describe("failure", () => {
        it("rejects an execution info id that is not a uuid without checking authorization", async () => {
            // Arrange
            const invalidInput = { executionInfoId: "not-a-uuid" };

            // Act
            const result =
                await exportConcessionExecutionInfoPdfAction(invalidInput);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["executionInfoId"]],
            });
            expect(canManageMock).not.toHaveBeenCalled();
            expect(exportPdfMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without exporting", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageMock.mockResolvedValue(authorizationFailure as never);

            // Act
            const result = await exportConcessionExecutionInfoPdfAction(input);

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(exportPdfMock).not.toHaveBeenCalled();
        });
    });
});
