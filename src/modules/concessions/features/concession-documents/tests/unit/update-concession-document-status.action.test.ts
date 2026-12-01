import { revalidatePath } from "next/cache";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { concessionDocumentsPath } from "../../application/concession-documents-path";
import * as updateStatus from "../../application/update-concession-document-status/update-concession-document-status";
import { updateConcessionDocumentStatusAction } from "../../application/update-concession-document-status/update-concession-document-status.action";

const revalidatePathMock = vi.mocked(revalidatePath);

let canManageConcessionDocumentMock: MockInstance<
    typeof concessionAuthorizationService.canManageConcessionDocument
>;
let updateStatusMock: MockInstance<
    typeof updateStatus.updateConcessionDocumentStatus
>;

const concessionDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const concession = { id: "019ee082-1de6-7000-a92b-01af505a2bb6" };
const concessionDocument = { id: concessionDocumentId };
const input = { concessionDocumentId };

beforeEach(() => {
    canManageConcessionDocumentMock = vi.spyOn(
        concessionAuthorizationService,
        "canManageConcessionDocument",
    );
    updateStatusMock = vi.spyOn(updateStatus, "updateConcessionDocumentStatus");
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateConcessionDocumentStatusAction", () => {
    describe("success", () => {
        it("deletes the document for an authorized manager and revalidates the documents page", async () => {
            // Arrange
            canManageConcessionDocumentMock.mockResolvedValue(
                success({ concessionDocument, concession }) as never,
            );
            updateStatusMock.mockResolvedValue(success());

            // Act
            const result = await updateConcessionDocumentStatusAction(input);

            // Assert
            expectSuccessResult(result);
            expect(updateStatusMock).toHaveBeenCalledWith({
                concession,
                concessionDocument,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                concessionDocumentsPath(concession as never),
            );
        });
    });

    describe("failure", () => {
        it("rejects an invalid document id without checking authorization", async () => {
            // Arrange
            const invalidInput = { concessionDocumentId: "not-a-uuid" };

            // Act
            const result =
                await updateConcessionDocumentStatusAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(canManageConcessionDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without deleting the document when the caller cannot manage it", async () => {
            // Arrange
            const forbidden = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageConcessionDocumentMock.mockResolvedValue(
                forbidden as never,
            );

            // Act
            const result = await updateConcessionDocumentStatusAction(input);

            // Assert
            expect(result).toBe(forbidden);
            expect(updateStatusMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the documents page", async () => {
            // Arrange
            canManageConcessionDocumentMock.mockResolvedValue(
                success({ concessionDocument, concession }) as never,
            );
            const lastRequired = failure({
                kind: failureKind.state,
                messageKeyword: "documentLastRequiredCannotBeDeleted",
            });
            updateStatusMock.mockResolvedValue(lastRequired);

            // Act
            const result = await updateConcessionDocumentStatusAction(input);

            // Assert
            expect(result).toBe(lastRequired);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
