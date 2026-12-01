import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const getProcedureDocumentEntryDownloadUrlSchema = z.object({
    procedureDocumentId: uuIdSchema,
    procedureDocumentEntryId: uuIdSchema,
});

export type GetProcedureDocumentEntryDownloadUrlFormInput = z.input<
    typeof getProcedureDocumentEntryDownloadUrlSchema
>;
export type GetProcedureDocumentEntryDownloadUrlInput = z.output<
    typeof getProcedureDocumentEntryDownloadUrlSchema
>;
