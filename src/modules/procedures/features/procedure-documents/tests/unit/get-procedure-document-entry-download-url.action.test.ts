import { beforeEach, describe, expect, it, vi } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const { getProcedureDocumentEntryDownloadUrlMock } = vi.hoisted(() => ({
    getProcedureDocumentEntryDownloadUrlMock: vi.fn(),
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedure: vi.fn(),
    },
}));

vi.mock(
    "../../application/get-procedure-document-entry-download-url/get-procedure-document-entry-download-url",
    () => ({
        getProcedureDocumentEntryDownloadUrl:
            getProcedureDocumentEntryDownloadUrlMock,
    }),
);

import { getProcedureDocumentEntryDownloadUrlAction } from "../../application/get-procedure-document-entry-download-url/get-procedure-document-entry-download-url.action";

const procedureDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc1";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getProcedureDocumentEntryDownloadUrlAction", () => {
    describe("failure", () => {
        it("rejects a malformed entry id without resolving the download url", async () => {
            // Arrange
            const invalidEntryId = "not-a-uuid";

            // Act
            const result = await getProcedureDocumentEntryDownloadUrlAction({
                procedureDocumentId,
                procedureDocumentEntryId: invalidEntryId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureDocumentEntryId"]],
            });
            expect(
                getProcedureDocumentEntryDownloadUrlMock,
            ).not.toHaveBeenCalled();
        });
    });
});
