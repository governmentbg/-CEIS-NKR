import { z } from "zod";
import { str } from "../../../application/localization/keywords";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "../../../application/validation";
import {
    DocumentContentTypeMaxLength,
    DocumentMaxSizeBytes,
    DocumentNameMaxLength,
    DocumentSha256HashBase64Length,
} from "../../domain/document";

export const invalidPresignedUploadUrlKeyword = str.core.documents.invalid;

export const createPresignedUploadUrlSchema = z.object({
    contentType: requiredStringSchema.pipe(
        maxLengthStringSchema(DocumentContentTypeMaxLength),
    ),
    isPrivate: z.boolean(),
    name: requiredStringSchema.pipe(
        maxLengthStringSchema(DocumentNameMaxLength),
    ),
    scopeId: uuIdSchema.nullable().optional(),
    sha256Hash: z.string().trim().length(DocumentSha256HashBase64Length),
    size: z.number().int().min(1).max(DocumentMaxSizeBytes),
});

export type CreatePresignedUploadUrlActionInput = z.input<
    typeof createPresignedUploadUrlSchema
>;

export type CreatePresignedUploadUrlInput = z.output<
    typeof createPresignedUploadUrlSchema
>;

export type CreatePresignedUploadUrlActionResult = {
    readonly document: {
        readonly bucket: string;
        readonly cloudName: string;
        readonly contentType: string;
        readonly id: string;
        readonly name: string;
        readonly scopeId: string | null;
        readonly sha256Hash: string;
        readonly size: number;
    };
    readonly uploadUrl: string;
    readonly uploadValidation: string;
};
