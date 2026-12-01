"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import { documentService } from "@/building-blocks/document";
import type { Result } from "@/building-blocks/domain/result";
import { folderAuthorizationService } from "../../folder-authorization-service";
import {
    type CreateFileEntryResult,
    createFileEntry,
} from "./create-file-entry";
import {
    type CreateFileEntryFormInput,
    createFileEntrySchema,
} from "./create-file-entry.validation";

export async function createFileEntryAction(
    input: CreateFileEntryFormInput,
): Promise<Result<CreateFileEntryResult>> {
    const validationResult = validateInput({
        schema: createFileEntrySchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concedentOrganizationId, documentId, name, parentFolderId } =
        validationResult.value;

    const [, documentResult] = await Promise.all([
        folderAuthorizationService.canManageFolderById(
            concedentOrganizationId,
            parentFolderId,
        ),
        documentService.validateForAttach({
            documentId,
            scopeId: parentFolderId,
        }),
    ]);

    if (!documentResult.isSuccess) {
        return documentResult;
    }

    const result = await createFileEntry({
        documentId: documentResult.value.id,
        name,
        parentFolderId,
    });

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        concedentOrganizationId === null
            ? "/admin/file-management"
            : `/concedent/${concedentOrganizationId}/file-management`,
    );

    return result;
}
