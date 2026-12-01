import { z } from "zod";
import { str } from "../../../application/localization/keywords";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "../../../application/validation";
import {
    DocumentBucketMaxLength,
    DocumentCloudNameMaxLength,
    DocumentContentTypeMaxLength,
    DocumentMaxSizeBytes,
    DocumentNameMaxLength,
    DocumentSha256HashBase64Length,
} from "../../domain/document";

export const invalidDocumentKeyword = str.core.documents.invalid;

export const createDocumentSchema = z.object({
    bucket: requiredStringSchema.pipe(
        maxLengthStringSchema(DocumentBucketMaxLength),
    ),
    cloudName: requiredStringSchema.pipe(
        maxLengthStringSchema(DocumentCloudNameMaxLength),
    ),
    contentType: requiredStringSchema.pipe(
        maxLengthStringSchema(DocumentContentTypeMaxLength),
    ),
    id: uuIdSchema,
    name: requiredStringSchema.pipe(
        maxLengthStringSchema(DocumentNameMaxLength),
    ),
    scopeId: uuIdSchema.nullable().optional(),
    sha256Hash: z.string().trim().length(DocumentSha256HashBase64Length),
    size: z.number().int().min(1).max(DocumentMaxSizeBytes),
    uploadValidation: requiredStringSchema,
});

export type CreateDocumentActionInput = z.input<typeof createDocumentSchema>;
export type CreateDocumentInput = z.output<typeof createDocumentSchema>;
