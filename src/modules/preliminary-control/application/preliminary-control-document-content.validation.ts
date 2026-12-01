import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import {
    formStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { ProcedureBatchPreliminaryControlHtmlContentMaxLength } from "../domain/procedure-batch-preliminary-control-document";
import { ProcedureBatchPreliminaryControlDocumentType } from "../domain/procedure-batch-preliminary-control-document-type";
import { sanitizePreliminaryControlHtml } from "./sanitize-preliminary-control-html";

// Shared by Save and Generate: both receive the editor's content and the
// concurrency token (the active version's id and updatedAt as loaded with the
// page), and Generate applies Save first.
export const preliminaryControlDocumentContentSchema = z.object({
    controlId: uuIdSchema,
    type: z.enum(ProcedureBatchPreliminaryControlDocumentType, {
        error: str.core.validation.invalidValue,
    }),
    htmlContent: formStringSchema
        .transform((value) => sanitizePreliminaryControlHtml(value))
        .pipe(
            z
                .string()
                .max(ProcedureBatchPreliminaryControlHtmlContentMaxLength, {
                    error: `${str.core.validation.maxLength}|max:${ProcedureBatchPreliminaryControlHtmlContentMaxLength}`,
                }),
        ),
    versionId: uuIdSchema,
    versionUpdatedAt: z.iso
        .datetime({ error: str.core.validation.invalid })
        .transform((value) => new Date(value)),
});

export type PreliminaryControlDocumentContentFormInput = z.input<
    typeof preliminaryControlDocumentContentSchema
>;
export type PreliminaryControlDocumentContentInput = z.output<
    typeof preliminaryControlDocumentContentSchema
>;
