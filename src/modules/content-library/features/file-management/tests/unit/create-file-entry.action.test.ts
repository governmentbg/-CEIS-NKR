import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    revalidatePathMock,
    canManageFolderByIdMock,
    validateForAttachMock,
    createFileEntryMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageFolderByIdMock: vi.fn(),
    validateForAttachMock: vi.fn(),
    createFileEntryMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        validateForAttach: validateForAttachMock,
    },
}));

vi.mock("../../folder-authorization-service", () => ({
    folderAuthorizationService: {
        canManageFolderById: canManageFolderByIdMock,
    },
}));

vi.mock("../../application/create-file-entry/create-file-entry", () => ({
    createFileEntry: createFileEntryMock,
}));

import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";

const concedentOrganizationId = createUuid();
const documentId = createUuid();
const parentFolderId = createUuid();
const name = "Annex 1.pdf";

function buildInput() {
    return { concedentOrganizationId, documentId, name, parentFolderId };
}

beforeEach(() => {
    vi.clearAllMocks();
    canManageFolderByIdMock.mockResolvedValue({ id: parentFolderId });
    validateForAttachMock.mockResolvedValue(success({ id: documentId }));
});

describe("createFileEntryAction", () => {
    describe("success", () => {
        it("creates the file entry from the validated document and revalidates the concedent's file management page", async () => {
            // Arrange
            createFileEntryMock.mockResolvedValue(
                success({ id: createUuid() }),
            );

            // Act
            const result = await createFileEntryAction(buildInput());

            // Assert
            expectSuccessResult(result);
            expect(canManageFolderByIdMock).toHaveBeenCalledWith(
                concedentOrganizationId,
                parentFolderId,
            );
            expect(validateForAttachMock).toHaveBeenCalledWith({
                documentId,
                scopeId: parentFolderId,
            });
            expect(createFileEntryMock).toHaveBeenCalledWith({
                documentId,
                name,
                parentFolderId,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/file-management`,
            );
        });

        it("revalidates the admin file management page for a system-scope request", async () => {
            // Arrange
            createFileEntryMock.mockResolvedValue(
                success({ id: createUuid() }),
            );

            // Act
            await createFileEntryAction({
                ...buildInput(),
                concedentOrganizationId: null,
            });

            // Assert
            expect(revalidatePathMock).toHaveBeenCalledWith(
                "/admin/file-management",
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without creating anything when the input is invalid", async () => {
            // Arrange
            const input = { ...buildInput(), name: "" };

            // Act
            const result = await createFileEntryAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(validateForAttachMock).not.toHaveBeenCalled();
            expect(createFileEntryMock).not.toHaveBeenCalled();
        });

        it("returns the document failure without creating the file entry", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.notFound,
                messageKeyword: str.contentLibrary.errors.fileNotFound,
            });
            validateForAttachMock.mockResolvedValue(rejection);

            // Act
            const result = await createFileEntryAction(buildInput());

            // Assert
            expect(result).toBe(rejection);
            expect(createFileEntryMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the page", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.notFound,
                messageKeyword: str.contentLibrary.errors.fileNotFound,
            });
            createFileEntryMock.mockResolvedValue(rejection);

            // Act
            const result = await createFileEntryAction(buildInput());

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
