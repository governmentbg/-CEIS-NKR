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

import { documentService } from "@/building-blocks/document";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { concessionDocumentsPath } from "../../application/concession-documents-path";
import * as updateCurrentVersion from "../../application/update-concession-document-current-version/update-concession-document-current-version";
import { updateConcessionDocumentCurrentVersionAction } from "../../application/update-concession-document-current-version/update-concession-document-current-version.action";

const revalidatePathMock = vi.mocked(revalidatePath);

let validateForAttachMock: MockInstance<
    typeof documentService.validateForAttach
>;
let canManageConcessionDocumentMock: MockInstance<
    typeof concessionAuthorizationService.canManageConcessionDocument
>;
let updateCurrentVersionMock: MockInstance<
    typeof updateCurrentVersion.updateConcessionDocumentCurrentVersion
>;

const concessionDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const documentId = "019ee082-4000-7000-a92b-04af505a2bb6";
const concession = { id: "019ee082-1de6-7000-a92b-01af505a2bb6" };
const concessionDocument = { id: concessionDocumentId };
const input = { concessionDocumentId, documentId };

beforeEach(() => {
    validateForAttachMock = vi.spyOn(documentService, "validateForAttach");
    canManageConcessionDocumentMock = vi.spyOn(
        concessionAuthorizationService,
        "canManageConcessionDocument",
    );
    updateCurrentVersionMock = vi.spyOn(
        updateCurrentVersion,
        "updateConcessionDocumentCurrentVersion",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateConcessionDocumentCurrentVersionAction", () => {
    describe("success", () => {
        it("attaches the validated document as the current version and revalidates the documents page", async () => {
            // Arrange
            canManageConcessionDocumentMock.mockResolvedValue(
                success({ concessionDocument, concession }) as never,
            );
            validateForAttachMock.mockResolvedValue(
                success({ id: documentId }) as never,
            );
            updateCurrentVersionMock.mockResolvedValue(success());

            // Act
            const result =
                await updateConcessionDocumentCurrentVersionAction(input);

            // Assert
            expectSuccessResult(result);
            expect(validateForAttachMock).toHaveBeenCalledWith({
                documentId,
                scopeId: concession.id,
            });
            expect(updateCurrentVersionMock).toHaveBeenCalledWith({
                concession,
                concessionDocument,
                documentId,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                concessionDocumentsPath(concession as never),
            );
        });
    });

    describe("failure", () => {
        it("rejects an invalid document id without checking authorization", async () => {
            // Arrange
            const invalidInput = { ...input, documentId: "not-a-uuid" };

            // Act
            const result =
                await updateConcessionDocumentCurrentVersionAction(
                    invalidInput,
                );

            // Assert
            expectFailureResult(result);
            expect(canManageConcessionDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without attaching the document when the caller cannot manage it", async () => {
            // Arrange
            const forbidden = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageConcessionDocumentMock.mockResolvedValue(
                forbidden as never,
            );

            // Act
            const result =
                await updateConcessionDocumentCurrentVersionAction(input);

            // Assert
            expect(result).toBe(forbidden);
            expect(validateForAttachMock).not.toHaveBeenCalled();
        });

        it("returns the document validation failure without updating the current version", async () => {
            // Arrange
            canManageConcessionDocumentMock.mockResolvedValue(
                success({ concessionDocument, concession }) as never,
            );
            const notAttachable = failure({
                kind: failureKind.notFound,
                messageKeyword: "documentNotFound",
            });
            validateForAttachMock.mockResolvedValue(notAttachable as never);

            // Act
            const result =
                await updateConcessionDocumentCurrentVersionAction(input);

            // Assert
            expect(result).toBe(notAttachable);
            expect(updateCurrentVersionMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the documents page", async () => {
            // Arrange
            canManageConcessionDocumentMock.mockResolvedValue(
                success({ concessionDocument, concession }) as never,
            );
            validateForAttachMock.mockResolvedValue(
                success({ id: documentId }) as never,
            );
            const notUpdated = failure({
                kind: failureKind.state,
                messageKeyword: "notEditable",
            });
            updateCurrentVersionMock.mockResolvedValue(notUpdated);

            // Act
            const result =
                await updateConcessionDocumentCurrentVersionAction(input);

            // Assert
            expect(result).toBe(notUpdated);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
