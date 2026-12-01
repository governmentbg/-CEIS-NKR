import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { documentService } from "@/building-blocks/document";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { getProcedureBatchClosingDocumentDownloadUrl } from "../../application/get-procedure-batch-closing-document-download-url/get-procedure-batch-closing-document-download-url";
import * as procedureBatchView from "../../application/get-procedure-batch-view/get-procedure-batch-view";

const organizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const closingDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const downloadUrl = { url: "https://storage.example.test/closing.pdf" };

function buildBatch(overrides: Record<string, unknown> = {}) {
    return {
        concedentOrganizationId: organizationId,
        closingDocument: { id: closingDocumentId },
        ...overrides,
    };
}

let getProcedureBatchViewMock: MockInstance<
    typeof procedureBatchView.getProcedureBatchView
>;
let createPresignedDownloadUrlMock: MockInstance<
    typeof documentService.createPresignedDownloadUrl
>;

beforeEach(() => {
    getProcedureBatchViewMock = vi.spyOn(
        procedureBatchView,
        "getProcedureBatchView",
    );
    createPresignedDownloadUrlMock = vi.spyOn(
        documentService,
        "createPresignedDownloadUrl",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getProcedureBatchClosingDocumentDownloadUrl", () => {
    describe("success", () => {
        it("returns a presigned download url for the batch's closing document", async () => {
            // Arrange
            getProcedureBatchViewMock.mockResolvedValue(buildBatch() as never);
            createPresignedDownloadUrlMock.mockResolvedValue(
                success(downloadUrl),
            );

            // Act
            const result = await getProcedureBatchClosingDocumentDownloadUrl({
                organizationId,
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(downloadUrl);
            expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith(
                closingDocumentId,
            );
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the batch belongs to another concedent", async () => {
            // Arrange
            getProcedureBatchViewMock.mockResolvedValue(
                buildBatch({
                    concedentOrganizationId:
                        "019ee082-9000-7000-a92b-09af505a2bb6",
                }) as never,
            );

            // Act
            const result = await getProcedureBatchClosingDocumentDownloadUrl({
                organizationId,
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the batch has no closing document yet", async () => {
            // Arrange
            getProcedureBatchViewMock.mockResolvedValue(
                buildBatch({ closingDocument: null }) as never,
            );

            // Act
            const result = await getProcedureBatchClosingDocumentDownloadUrl({
                organizationId,
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found failure when the batch does not exist", async () => {
            // Arrange
            getProcedureBatchViewMock.mockResolvedValue(null);

            // Act
            const result = await getProcedureBatchClosingDocumentDownloadUrl({
                organizationId,
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
