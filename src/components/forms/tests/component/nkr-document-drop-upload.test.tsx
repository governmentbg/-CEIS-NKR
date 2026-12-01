import { fireEvent, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    allowedDocumentFileOrArchiveContentTypes,
    calculateFileSha256Hash,
    createDocumentAction,
    createPresignedUploadUrlAction,
} from "@/building-blocks/document-client";
import { success } from "@/building-blocks/domain/result";
import { NkrDocumentDrop } from "@/components/forms/nkr-document-drop";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

vi.mock("sonner", () => ({
    toast: {
        error: vi.fn(),
        loading: vi.fn(),
        success: vi.fn(),
    },
}));

vi.mock("@/building-blocks/document-client", async (importOriginal) => ({
    ...(await importOriginal()),
    calculateFileSha256Hash: vi.fn(),
    createDocumentAction: vi.fn(),
    createPresignedUploadUrlAction: vi.fn(),
}));

const fetchMock = vi.fn();

const scopeId = "11111111-1111-7111-8111-111111111111";
const documentId = "22222222-2222-7222-8222-222222222222";
const sha256Hash = "a".repeat(64);
const uploadUrl = "https://storage.example.test/upload?signature=abc";
const uploadValidation = { token: "validation-token" };

function dropFile(file: File) {
    const onUploadedAction = vi.fn();
    const { getByRole } = renderWithLocalization(
        <NkrDocumentDrop
            accept={allowedDocumentFileOrArchiveContentTypes}
            onUploadedAction={onUploadedAction}
            scopeId={scopeId}
        />,
    );

    fireEvent.drop(getByRole("button"), { dataTransfer: { files: [file] } });

    return { onUploadedAction };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    vi.mocked(calculateFileSha256Hash).mockResolvedValue(sha256Hash);
    vi.mocked(createPresignedUploadUrlAction).mockResolvedValue(
        success({ document: {}, uploadUrl, uploadValidation }) as never,
    );
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    vi.mocked(createDocumentAction).mockResolvedValue(
        success({ documentId }) as never,
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("NkrDocumentDrop upload", () => {
    describe("success", () => {
        it.each([
            { name: "Документация.rar", contentType: "application/vnd.rar" },
            { name: "Документация.ZIP", contentType: "application/zip" },
        ])(
            "uploads $name reported without a type as $contentType",
            async ({ name, contentType }) => {
                // Arrange
                const file = new File(["content"], name, { type: "" });

                // Act
                const { onUploadedAction } = dropFile(file);

                // Assert
                await waitFor(() =>
                    expect(onUploadedAction).toHaveBeenCalledWith(
                        documentId,
                        file,
                    ),
                );
                expect(createPresignedUploadUrlAction).toHaveBeenCalledWith(
                    expect.objectContaining({ contentType, name }),
                );
                expect(fetchMock).toHaveBeenCalledWith(uploadUrl, {
                    body: file,
                    headers: { "Content-Type": contentType },
                    method: "PUT",
                });
            },
        );

        it("keeps the type the browser reports", async () => {
            // Arrange
            const contentType = "application/x-zip-compressed";
            const file = new File(["content"], "Документация.zip", {
                type: contentType,
            });

            // Act
            const { onUploadedAction } = dropFile(file);

            // Assert
            await waitFor(() =>
                expect(onUploadedAction).toHaveBeenCalledWith(documentId, file),
            );
            expect(createPresignedUploadUrlAction).toHaveBeenCalledWith(
                expect.objectContaining({ contentType }),
            );
        });

        it("rejects a file without a type whose extension is not an archive", () => {
            // Arrange
            const file = new File(["content"], "Appendix 7.7z", { type: "" });

            // Act
            dropFile(file);

            // Assert
            expect(toast.error).toHaveBeenCalled();
            expect(createPresignedUploadUrlAction).not.toHaveBeenCalled();
        });
    });
});
