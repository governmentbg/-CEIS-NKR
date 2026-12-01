import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { FolderNameMaxLength } from "../../domain/folder";

export const createFolderSchema = z
    .object({
        concedentOrganizationId: uuIdSchema.nullable(),
        name: requiredStringSchema.pipe(
            maxLengthStringSchema(FolderNameMaxLength),
        ),
        parentFolderId: uuIdSchema.nullable(),
    })
    .refine(
        ({ concedentOrganizationId, parentFolderId }) =>
            concedentOrganizationId === null || parentFolderId !== null,
        {
            error: str.core.validation.required,
            path: ["parentFolderId"],
        },
    );

export type CreateFolderFormInput = z.input<typeof createFolderSchema>;
export type CreateFolderInput = z.output<typeof createFolderSchema>;
